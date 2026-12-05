import test from 'node:test';
import assert from 'node:assert/strict';
import {OrthographicCamera,Vector3,Quaternion} from '../vendor/three.module.min.js';
import {createThrowCamera} from '../src/dice/dice-camera.js';
import { EDGE } from '../src/dice/dice-physics.js';

test('camera takes its first frame from the displayed pose and eases into each view',()=>{
  const camera=new OrthographicCamera(-4,4,4,-4,.1,40);
  const movement=createThrowCamera(camera);
  const bodies=[{position:new Vector3(0,1,0),quaternion:new Quaternion(),velocity:new Vector3()}];
  const snapshot=()=>[camera.position.y,camera.position.z,camera.quaternion.x,camera.zoom];
  const angle=()=>2*Math.atan2(-camera.quaternion.x,camera.quaternion.w)*180/Math.PI;
  for(const [target,reading] of [[65,false],[88,true],[65,false]]){
    const before=snapshot(),initialAngle=angle();
    if(reading)movement.rest(target,bodies);else movement.begin(target);
    movement.advance(0,bodies);
    assert.deepEqual(snapshot(),before);
    let last=initialAngle,frame=0;
    for(;frame<100;frame++){
      const done=movement.advance(1/60,bodies);
      const current=angle(),distance=Math.abs(current-last);
      assert.ok(distance<2,'camera jumped '+distance+' degrees');
      assert.ok(Math.abs(target-current)<=Math.abs(target-last)+1e-7);
      last=current;if(done)break;
    }
    assert.ok(frame>10&&frame<100);
    assert.ok(Math.abs(angle()-target)<.001);
  }
});

test('a fast pickup keeps the entire die inside the throw frame', () => {
  const camera = new OrthographicCamera(-8, 8, 3.95, -3.95, 0.1, 40);
  const framing = createThrowCamera(camera);
  const die = { position: new Vector3(0, 1.72, -1.48), quaternion: new Quaternion() };
  const corner = new Vector3();
  framing.begin(65);
  for (let frame = 0; frame <= 20; frame++) {
    const t = frame / 20;
    die.position.y = 1.72 + (7.17 - 1.72) * t * t * (3 - 2 * t);
    framing.advance(1 / 60, [die], true);
    for (const y of [-1, 1]) for (const z of [-1, 1]) {
      corner.set(0, y * EDGE / 2, z * EDGE / 2).add(die.position).project(camera);
      assert.ok(Math.abs(corner.y) <= 0.966, 'leave room around the moving die');
    }
  }
});

test('a new throw starts at the displayed zoom even after an unusually wide flight', () => {
  const camera = new OrthographicCamera(-4,4,4,-4,.1,40);
  const movement = createThrowCamera(camera);
  const die = {position:new Vector3(0,1,0),quaternion:new Quaternion()};
  movement.begin(65,0.65);
  for (let i=0;i<90;i++) movement.advance(1/60,[die]);
  const before = camera.zoom;
  movement.beginThrow([new Float32Array([0,7,-1.5,0,0,0,1,0,0,0])]);
  movement.advance(0,[die],true);
  assert.equal(camera.zoom,before);
  let last = before;
  for(let i=0;i<120;i++){
    movement.advance(1/60,[die],true);
    assert.ok(Math.abs(last-camera.zoom)<0.03);
    last=camera.zoom;
  }
});
