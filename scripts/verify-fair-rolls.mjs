import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from '../vendor/three.module.min.js';
import { createSimulation, RIM_RADIUS, SIDES } from '../src/dice/dice-physics.js';
import { drawFairFaces } from '../src/dice/fair-faces.js';
import { createDiceReplay } from '../src/dice/replay.js';
import { role } from '../src/game/rules.js';

// Fix the launch sequence and exercise each possible result through the game replay.
let seed = 2034981;
function randomLaunch() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
let draws = 0;
const replay = createDiceReplay(undefined, () => drawFairFaces(buffer => {
  assert.ok(draws < 216, 'unexpected extra result draw');
  buffer[0] = draws++;
}));
const simulation = createSimulation(randomLaunch);
const display = simulation.dice.map(body => ({
  position: new Vector3().copy(body.position),
  quaternion: new Quaternion().copy(body.quaternion),
  velocity: new Vector3()
}));
function readDisplayedFace(die) {
  let highest = -Infinity;
  let value;
  for (const face of SIDES) {
    const height = new Vector3(...face.normal).applyQuaternion(die.quaternion).y;
    if (height > highest) {
      highest = height;
      value = face.value;
    }
  }
  return value;
}

let label, priorPose, firstFrame, nextFrame;
globalThis.requestAnimationFrame = callback => { nextFrame = callback; };
const roll = replay.player({
  simulation, display,
  framing: { beginThrow() {}, advance: () => true, rest() {} },
  glow: { clear() {} },
  canvas: { setAttribute(key, value) { if (key === 'aria-label') label = value; } },
  draw() {
    if (!firstFrame) return;
    display.forEach((die, i) => {
      assert.ok(die.position.distanceTo(priorPose[i].position) < 1e-5);
      assert.ok(1 - Math.abs(die.quaternion.dot(priorPose[i].orientation)) < 1e-5);
    });
    firstFrame = false;
  }
});

let complete = 0, invalid = 0, outside = 0;
const roleCounts = new Map();
while (complete < 216) {
  assert.ok(complete + invalid < 600, 'simulation failed to produce enough valid throws');
  const previousDraws = draws;
  priorPose = display.map(die => ({ position: die.position.clone(), orientation: die.quaternion.clone() }));
  firstFrame = true;
  let predicted;
  const result = roll({ onBeforeThrow(value) { predicted = value; } });
  await Promise.resolve();
  for (let frame = 0; nextFrame; frame++) {
    assert.ok(frame < 1000, 'replay did not finish');
    const render = nextFrame;
    nextFrame = undefined;
    render(frame * 1000 / 60);
  }

  const { faces } = await result;
  assert.deepEqual(faces, predicted.faces);
  if (!faces) {
    invalid++;
    if (display.some(({position: p}) => Math.hypot(p.x, p.z) >= RIM_RADIUS || p.y < 0)) outside++;
    assert.equal(draws, previousDraws);
    assert.equal(label, '振り直し');
    continue;
  }

  const expected = [Math.floor(complete / 36) + 1, Math.floor(complete / 6) % 6 + 1, complete % 6 + 1];
  assert.equal(draws, previousDraws + 1);
  assert.deepEqual(faces, expected);
  assert.deepEqual(display.map(readDisplayedFace), expected);
  assert.equal(label, '出た目 ' + expected.join('、'));
  const name = role(faces)?.name ?? '役なし';
  roleCounts.set(name, (roleCounts.get(name) ?? 0) + 1);
  complete++;
}
// Count the invalid attempts too, so a run of frequent cup exits cannot pass
// simply by retrying until every ordered triple has appeared.
assert.ok(outside / (complete + invalid) < .05, 'cup exits: '+outside);
assert.equal(roleCounts.get('ピンゾロ'), 1);
assert.equal(roleCounts.get('シゴロ'), 6);
assert.equal(roleCounts.get('ヒフミ'), 6);
assert.equal(roleCounts.get('役なし'), 108);
console.log(`216通りすべてで画面上の上面と判定が一致しました。無効投 ${invalid} 回（場外 ${outside} 回）、抽選 ${draws} 回。`);
