import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from '../vendor/three.module.min.js';
import { createSimulation } from '../src/dice/dice-physics.js';
import { createDiceReplay } from '../src/dice/replay.js';

test('the throw waits for its cue and plays contacts during the recorded roll', async t => {
  const events = [];
  const replay = createDiceReplay(() => events.push('contact'));
  let seed = 12;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const simulation = createSimulation(random, replay.onContact);
  const display = simulation.dice.map(body => ({
    position: new Vector3().copy(body.position),
    quaternion: new Quaternion().copy(body.quaternion),
    velocity: new Vector3()
  }));
  let nextFrame;
  const previousFrame = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  globalThis.requestAnimationFrame = callback => { nextFrame = callback; };
  t.after(() => {
    if (previousFrame) Object.defineProperty(globalThis, 'requestAnimationFrame', previousFrame);
    else delete globalThis.requestAnimationFrame;
  });

  let firstReadable, lastFrameTime = 0;
  const roll = replay.player({
    simulation, display,
    framing: { beginThrow() {}, advance: () => true, rest() { events.push('rest'); } },
    canvas: { setAttribute(_, label) { if (label.startsWith('出た目')) firstReadable ??= lastFrameTime; } }, glow: { clear() {} }, draw() {}
  });
  let releaseCue;
  let predicted;
  const result = roll({
    onBeforeThrow(value) {
      predicted = value;
      events.push('cue');
      return new Promise(resolve => { releaseCue = resolve; });
    },
    onLaunch() { events.push('launch'); },
    onMidAir() { events.push('air'); }
  });
  assert.deepEqual(events, ['cue']);
  assert.equal(roll(), result);
  assert.equal(nextFrame, undefined);
  releaseCue();
  await Promise.resolve();
  assert.deepEqual(events, ['cue']);

  let frames = 0;
  while (nextFrame && frames < 1000) {
    const callback = nextFrame;
    nextFrame = undefined;
    lastFrameTime = frames++ * (1000 / 60);
    callback(lastFrameTime);
  }
  assert.ok(frames < 1000);
  assert.equal(await result, predicted);
  assert.equal(events.filter(e => e === 'launch').length, 1);
  assert.equal(events.filter(e => e === 'air').length, 1);
  assert.ok(events.indexOf('air') > events.indexOf('launch'));
  assert.ok(events.indexOf('contact') > events.indexOf('air'));
  assert.equal(predicted.faces?.length, 3);
  assert.ok(lastFrameTime-firstReadable >= 780, 'hold the readable faces before the role banner');
  assert.equal(events.filter(e => e === 'rest').length, 1);
  assert.ok(events.indexOf('rest') > events.indexOf('contact'));
});
