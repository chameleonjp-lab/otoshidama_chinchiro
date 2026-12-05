// The off-screen hand gathers the dice, carries them together and opens.
import { Vec3 } from '../../vendor/cannon-es.js';

const axes = ['x', 'y', 'z'];
const tau = 2 * Math.PI;
// The centre drops about .08 units as the fingers open. At 4.5 cm per
// unit this hold gives a 36.4 cm centre-to-rim clearance at full release.
export const gripClearance = 8.18;

export function planPickup(starts, random, step, rimHeight) {
  const angle = random() * tau;
  const reach = 0.20 + 0.65 * random();
  const handX = reach * Math.cos(angle);
  const handZ = reach * Math.sin(angle);
  const palmSlope = (random() - 0.5) * 0.16;
  const height = rimHeight + gripClearance + (random() - 0.5) * 0.16;
  const handTravel = Math.max(...starts.map(start => Math.abs(height - start.y)));
  const carrySteps = Math.round((0.15 + 0.055 * handTravel) / step);
  const settleSteps = Math.round((0.075 + 0.025 * random()) / step);
  const gapSteps = Math.round((0.014 + 0.009 * random()) / step);
  const order = [0, 1, 2];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return starts.map((start, i) => {
    const target = {
      x: start.x * 0.75 + handX,
      y: height + palmSlope * (start.x * Math.cos(angle) + start.z * Math.sin(angle)),
      z: start.z * 0.75 + handZ
    };
    const openStart = carrySteps + settleSteps + gapSteps * order[i];
    const openSteps = Math.round(0.046 / step);
    // As the support slides toward the last fingertip it tips the die.
    const fingerAngle = angle + (i - 1) * 1.6 + (random() - 0.5) * 1.1;
    const offset = 0.09 + random() * 0.08;
    return { carry: { start, target, endStep: carrySteps }, openStart, openSteps,
      endStep: openStart + openSteps,
      contact: new Vec3(Math.cos(fingerAngle) * offset, 0, Math.sin(fingerAngle) * offset) };
  });
}

// Guide a body to a stationary grip, using the same contact solver as the fall.
export function guideDie(die, plan, n, step, gravityY) {
  // A stationary hand can hold long enough for the solver to put the die to sleep.
  die.wakeUp();
  const duration = plan.endStep * step;
  const t = Math.min(1, (n + 0.5) / plan.endStep);
  const moving = n < plan.endStep;
  for (const axis of axes) {
    const delta = plan.target[axis] - plan.start[axis];
    const position = plan.start[axis] + delta * t * t * (3 - 2 * t);
    const speed = moving ? delta * 6 * t * (1 - t) / duration : 0;
    const accel = moving ? delta * (6 - 12 * t) / (duration * duration) : 0;
    const tracking = 120 * (position - die.position[axis]) + 13 * (speed - die.velocity[axis]);
    die.force[axis] += die.mass * (accel + tracking - (axis === 'y' ? gravityY : 0));
    die.torque[axis] -= die.inertia[axis] * 26 * die.angularVelocity[axis];
  }
}

const support = new Vec3();
export function releaseFromGrip(die, plan, n, step, gravityY) {
  if (n < plan.openStart) {
    guideDie(die, plan.carry, n, step, gravityY);
  } else if (n < plan.endStep) {
    const opened = (n - plan.openStart + 0.5) / plan.openSteps;
    support.set(0, -gravityY * die.mass * (1 - opened), 0);
    die.applyForce(support, plan.contact);
  }
}

// A die that has actually left play needs a path around the outside of the
// bowl. Pulling it directly toward the centre can trap it underneath the base.
export function planRetrieval(dice, rim, step, outside) {
  const stages = dice.map((die, index) => {
    const { x, y, z } = die.position;
    const radius = Math.hypot(x, z);
    if (!outside(die)) return [];
    const angle = radius > 0.01 ? Math.atan2(z, x) : index * tau / 3;
    const radial = (r, h) => ({ x: r * Math.cos(angle), y: h, z: r * Math.sin(angle) });
    const waypoints = [radial(rim + 1.9, y), radial(rim + 1.9, 5.3), radial(rim * 0.56, 4.5)];
    let start = die.position.clone();
    return waypoints.map((target, stage) => {
      const duration = [0.3, 0.4, 0.32][stage];
      const segment = { start, target, endStep: Math.round(duration / step) };
      start = target;
      return segment;
    });
  });
  const steps = Math.max(...stages.map(path => path.reduce((sum, segment) => sum + segment.endStep, 0)));
  return { stages, steps };
}
