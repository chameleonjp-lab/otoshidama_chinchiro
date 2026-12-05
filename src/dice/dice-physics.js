import { gatherForTurn, liftInGrip } from './grip-turn.js';
import { planPickup, guideDie, planRetrieval, releaseFromGrip } from './pickup.js';
import {trackContactSounds} from '../audio/contact-sound.js';
import { Body, Box, Cylinder, Material, Quaternion, Vec3, World } from '../../vendor/cannon-es.js';

// Coordinates use 4.5 cm per unit; values in metres are used to derive gravity.
export const EDGE = 0.66;
export const FLOOR_RADIUS = 2.6;
export const RIM_RADIUS = 4.00;
export const RIM_HEIGHT = 2.54;
export const STEP = 1 / 240;
export const SIDES = [
  { value: 1, normal: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { value: 6, normal: [0, -1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { value: 2, normal: [1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { value: 5, normal: [-1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { value: 3, normal: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { value: 4, normal: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] }
];
const normals = SIDES.map(side => new Vec3(...side.normal));
export const PROFILE = [[FLOOR_RADIUS,0],[RIM_RADIUS,RIM_HEIGHT]];
const half = EDGE / 2;
const testAxis = new Vec3();
const degreesToCosine = degrees => Math.cos(degrees * Math.PI / 180);

export function upperFace(q) {
  let best = -1, result = null;
  for (let i = 0; i < SIDES.length; i++) {
    q.vmult(normals[i], testAxis);
    if (testAxis.y > best) {
      best = testAxis.y;
      result = SIDES[i].value;
    }
  }
  return best > degreesToCosine(13) ? result : null;
}

export function createSimulation(random = Math.random, onImpact) {
  const world = new World({ gravity: new Vec3(0, -9.81 / 0.045, 0), allowSleep: true });
  world.defaultContactMaterial.friction = 0.1;
  world.defaultContactMaterial.restitution = 0.39;
  world.solver.iterations = 16;
  const shell = new Body({ mass: 0, material: new Material('glazed-ceramic') });
  shell.addShape(new Cylinder(FLOOR_RADIUS+.04,FLOOR_RADIUS+.04,.2,48), new Vec3(0, -0.1, 0));

  // The inner faces of the overlapping wall panels follow the visible bowl profile.
  const n = 24;
  // The overlapping tangent panels share a smooth glaze. The flat base supplies
  // the friction that slows the dice; seams must not apply it a second time.
  const glaze = new Material({friction:0});
  for(let layer=1;layer<PROFILE.length;layer++){
    const [ra,ha]=PROFILE[layer-1], [rb,hb]=PROFILE[layer];
    const rise=(hb-ha)/(rb-ra);
    const r0=Math.max(0,ra+(-.30-ha)/rise),r1=Math.min(RIM_RADIUS+.12,ra+(RIM_HEIGHT-ha)/rise);
    const h0=ha+rise*(r0-ra),h1=ha+rise*(r1-ra);
    const angle = Math.atan2(r1-r0,h1-h0);
    const slopeLength = Math.hypot(r1-r0,h1-h0);
    const thickness = .055;
    const radius=(r0+r1)/2+thickness*Math.cos(angle);
    const shape=new Box(new Vec3((RIM_RADIUS+.20)*Math.tan(Math.PI/n)*1.10,slopeLength/2+.007,thickness));
    shape.material = glaze;
    for(let i=0;i<n;i++){
      const phi=2*Math.PI*i/n;
      const rotation=new Quaternion().setFromAxisAngle(new Vec3(0,1,0),phi)
        .mult(new Quaternion().setFromAxisAngle(new Vec3(1,0,0),angle));
      shell.addShape(shape,new Vec3(Math.sin(phi)*radius,(h1+h0)/2-thickness*Math.sin(angle),Math.cos(phi)*radius),rotation);
    }
  }
  world.addBody(shell);
  const dice = [];
  const geometry = new Box(new Vec3(half, half, half));
  const material = new Material({friction:.64});
  geometry.material=material;
  for (let i = 0; i < 3; i++) {
    const body = new Body({ mass: 0.007, shape: geometry, material,
      linearDamping: 0.035, angularDamping: 0.024, sleepSpeedLimit: 0.45, sleepTimeLimit: 0.16 });
    body.position.set((i - 1) * EDGE * 1.12, half, i === 1 ? -EDGE : .08);
    // Preview faces are staged. The next pickup starts from these same poses.
    body.quaternion.setFromEuler(0, i * 0.28 - 0.25, i * Math.PI / 2, 'YXZ');
    world.addBody(body);
    dice.push(body);
  }
  let elapsed = 0, steadyTime=0;
  const lastRest=dice.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}));
  const contacts=onImpact?trackContactSounds(world,dice,shell,RIM_RADIUS,onImpact):null;
  // Even a die resting against the underside must travel around the rim.
  const outside = body => body.position.y < 0 || Math.hypot(body.position.x, body.position.z) > RIM_RADIUS + half + 0.12;
  let plans = [];
  let stepIndex = 0;
  let lastRelease = 0;
  let retrieval = { stages: [], steps: 0 };
  function toss() {
    elapsed = 0;
    steadyTime = 0;
    stepIndex = 0;
    contacts?.reset();
    retrieval = planRetrieval(dice, RIM_RADIUS, STEP, outside);
    const starts = dice.map((die, i) => retrieval.stages[i].at(-1)?.target ?? die.position.clone());
    plans = planPickup(starts, random, STEP, RIM_HEIGHT);
    const releases = plans.map(plan => retrieval.steps + plan.endStep);
    lastRelease = Math.max(...releases);
    for (const die of dice) die.wakeUp();
    return releases;
  }
  function advance() {
    if (stepIndex < retrieval.steps) {
      retrieval.stages.forEach((path, i) => {
        let localStep = stepIndex;
        for (const segment of path) {
          if (localStep < segment.endStep) {
            guideDie(dice[i], segment, localStep, STEP, world.gravity.y);
            break;
          }
          localStep -= segment.endStep;
        }
      });
    } else if (stepIndex < lastRelease) {
      for (let i = 0; i < dice.length; i++) {
        releaseFromGrip(dice[i], plans[i], stepIndex - retrieval.steps, STEP, world.gravity.y);
      }
    }
    stepIndex++;
    world.step(STEP);
    contacts?.step(STEP);
    elapsed += STEP;
    if (stepIndex <= lastRelease) return;
    if (dice.some(outside))
      return { faces: null };
    const allResting=dice.every(body=>body.sleepState===Body.SLEEPING);
    if(!allResting) {
      let changed=false;
      for(let i=0;i<3;i++){
        const b=dice[i], q=b.quaternion, previous=lastRest[i];
        const dist=previous.p.distanceSquared(b.position);
        const dq=Math.abs(q.x*previous.q.x+q.y*previous.q.y+q.z*previous.q.z+q.w*previous.q.w);
        if(dist>.000064 || dq < .999976)changed=true;
      }
      if(changed){
        steadyTime=0;
        dice.forEach((b,i)=>{lastRest[i].p.copy(b.position);lastRest[i].q.copy(b.quaternion)});
      }else steadyTime+=STEP;
    }
    if (allResting || steadyTime>=.26) {
      const values = dice.map(body => upperFace(body.quaternion));
      const inside = dice.every(({ position: p }) => Math.hypot(p.x, p.z) < RIM_RADIUS && p.y < RIM_HEIGHT + half);
      // A lower die under another die has no inspectable top face.
      const stacked = dice.some((a, i) => dice.slice(i + 1).some(b =>
        Math.abs(a.position.y-b.position.y) > EDGE*0.55 &&
        Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z) < EDGE*1.04));
      return { faces: inside && !stacked && values.every(value => value !== null) ? values : null };
    }
    return elapsed > 5 ? { faces: null } : undefined;
  }
  function prepareGrip(capture) {
    contacts?.reset();
    return gatherForTurn(dice, world, STEP, RIM_RADIUS, outside, () => {
      contacts?.step(STEP);
      capture();
    });
  }
  function turnInGrip(capture) { liftInGrip(dice, STEP, RIM_HEIGHT, capture); }
  return { dice, toss, advance, prepareGrip, turnInGrip };
}
