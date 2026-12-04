import test from 'node:test';
import assert from 'node:assert/strict';
import {OrthographicCamera,Vector3,Quaternion} from '../vendor/three.module.min.js';
import {createThrowCamera} from '../src/dice/dice-camera.js';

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
