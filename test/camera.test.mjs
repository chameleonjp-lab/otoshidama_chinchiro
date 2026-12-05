import test from 'node:test';
import assert from 'node:assert/strict';
import {OrthographicCamera,Vector3} from '../vendor/three.module.min.js';
import {createThrowCamera} from '../src/dice/dice-camera.js';
import {EDGE} from '../src/dice/dice-physics.js';
import {bowlOutline} from '../src/dice/bowl-art.js';

const frame = positions => Float32Array.from(positions.flatMap(([x,y,z]) => [x,y,z,0,0,0,1,0,0,0]));
const flight = [
  [[-.74,.33,.08],[0,.33,-.66],[.74,.33,.08]],
  [[-.82,11.8,-.9],[.3,11.7,.2],[1,11.65,.85]],
  [[-3.3,2.7,.8],[.4,1.2,-2.1],[.3,.9,2.9]]
];
const dice = [[-1.6,.34,1.3],[-.5,.35,1.6],[.25,.33,.8]].map(p => ({position:new Vector3(...p)}));
const pitch = camera => 2*Math.atan2(-camera.quaternion.x,camera.quaternion.w)*180/Math.PI;
const snapshot = camera => [...camera.position,camera.zoom,pitch(camera)];
function within(camera,position,margin) {
  const screen = position.clone().project(camera);
  assert.ok(Math.max(Math.abs(screen.x),Math.abs(screen.y)) < margin, 'clipped at '+screen.toArray());
}

for (const [width,height] of [[402,700],[800,234],[360,360]]) {
  test('flight fits the whole trajectory and the close-up fits all dice at '+width+'×'+height, () => {
    const h = Math.max(4.55,4.55*height/width), w = h*width/height;
    const camera = new OrthographicCamera(-w,w,h,-h,.1,40);
    const movement = createThrowCamera(camera);
    for (let turn=0;turn<2;turn++) {
      const before = snapshot(camera);
      movement.beginThrow(flight.map(frame));
      movement.advance(0);
      assert.deepEqual(snapshot(camera),before);
      while (!movement.advance(1/60)) {}
      for (const poses of flight) for (const p of poses) {
        for (const x of [-1,1]) for (const y of [-1,1]) for (const z of [-1,1]) {
          within(camera,new Vector3(...p).add(new Vector3(x,y,z).multiplyScalar(EDGE/2)),.97);
        }
      }
      for (let i=0;i<72;i++) {
        const a = i*Math.PI/36;
        for (const [radius,y] of bowlOutline) {
          within(camera,new Vector3(radius*Math.cos(a),y,radius*Math.sin(a)),.93);
        }
      }
      const flightZoom = camera.zoom;
      movement.rest(86,dice);
      let lastPitch = pitch(camera),lastZoom = flightZoom;
      for(let i=0;i<60;i++) {
        movement.advance(1/60);
        assert.ok(pitch(camera)>=lastPitch-1e-8 && pitch(camera)-lastPitch<1.8);
        assert.ok(camera.zoom>=lastZoom-1e-8 && camera.zoom-lastZoom<.125);
        lastPitch=pitch(camera);lastZoom=camera.zoom;
      }
      assert.ok(Math.abs(pitch(camera)-86)<.001 && camera.zoom>flightZoom*1.7);
      for (const {position} of dice) {
        for(const x of [-1,1])for(const z of [-1,1]){
          within(camera,position.clone().add(new Vector3(x,1,z).multiplyScalar(EDGE/2)),.95);
        }
      }
    }
  });
}
