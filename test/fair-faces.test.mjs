import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from '../vendor/three.module.min.js';
import { drawFairFaces, gripOrientation } from '../src/dice/fair-faces.js';
import { SIDES } from '../src/dice/dice-physics.js';
import { createDiceReplay } from '../src/dice/replay.js';

test('each ordered triple has exactly one accepted byte; all 40 spare bytes retry', () => {
  const counts = new Map();
  for (let n = 0; n < 256; n++) {
    let calls = 0;
    const faces = drawFairFaces(buf => { buf[0] = calls++ ? 5 : n; });
    assert.equal(calls, n < 216 ? 1 : 2);
    if (n < 216) {
      assert.deepEqual(faces, [Math.floor(n / 36) + 1, Math.floor(n / 6) % 6 + 1, n % 6 + 1]);
      const key = faces.join('');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    } else {
      assert.deepEqual(faces, [1, 1, 6]);
    }
  }
  assert.equal(counts.size, 216);
  assert.ok([...counts.values()].every(n => n === 1));
});

test('all 36 physical and numbered top pairs use a proper rigid cube turn', () => {
  const vector = a => new Vector3(...a);
  for (const raw of SIDES) for (const target of SIDES) {
    const q = gripOrientation(target.value, raw.value, new Quaternion());
    assert.ok(vector(target.normal).applyQuaternion(q).distanceTo(vector(raw.normal)) < 1e-6);
    for (const side of SIDES) {
      const v = vector(side.normal).applyQuaternion(q);
      assert.ok(SIDES.some(other => v.distanceTo(vector(other.normal)) < 1e-6));
    }
  }
});

test('a physically invalid roll does not read a result byte', async t => {
  const display = [0, 1, 2].map(() => ({ position: new Vector3(), velocity: new Vector3(), quaternion: new Quaternion() }));
  let reads = 0;
  const replay = createDiceReplay(undefined, () => { reads++; return [1,1,1]; });
  const sim = { dice: display, prepareGrip: () => true, turnInGrip() {}, toss: () => [1,2,3], advance: () => ({faces:null}) };
  let tick;
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  globalThis.requestAnimationFrame = fn => { tick = fn; };
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'requestAnimationFrame', descriptor);
    else delete globalThis.requestAnimationFrame;
  });
  const roll = replay.player({ simulation: sim, display, framing: { beginThrow(){}, advance:()=>true, rest(){} },
    glow: {clear(){}}, canvas: {setAttribute(){}}, draw(){} });
  const result = roll();
  let time = 0;
  while (tick) { const fn = tick; tick = undefined; fn(time += 16); }
  assert.deepEqual(await result, {faces:null});
  assert.equal(reads, 0);
});
