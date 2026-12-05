import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation, RIM_HEIGHT, RIM_RADIUS, STEP } from '../src/dice/dice-physics.js';

test('pickup continues from the previous resting pose and releases each moving die separately', () => {
  let seed = 42;
  const sim = createSimulation(() => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32));
  for (let turn = 0; turn < 3; turn++) {
    const start = sim.dice.map(b => [b.position.clone(), b.quaternion.clone()]);
    const releases = sim.toss();
    assert.equal(new Set(releases).size, 3);
    assert.ok((Math.max(...releases) - Math.min(...releases)) * STEP <= 0.06);
    sim.dice.forEach((b, i) => {
      assert.deepEqual(b.position, start[i][0]);
      assert.deepEqual(b.quaternion, start[i][1]);
    });
    let result;
    for (let n = 1; !result && n < 1400; n++) {
      result = sim.advance();
      const released = releases.indexOf(n);
      if (released >= 0) {
        assert.ok(sim.dice[released].velocity.y < 0, 'falling on release');
        assert.ok(sim.dice[released].angularVelocity.length() > 0.5, 'tips as the finger opens');
      }
    }
    assert.ok(result);
  }
});

test('a die below the bowl can be retrieved and rolled again', () => {
  let seed = 135;
  const sim = createSimulation(() => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32));
  sim.dice[0].position.set(3.1, -1.51, 0);
  sim.dice[0].velocity.set(3, -7, 1);
  const releases = sim.toss();
  assert.ok(Math.min(...releases) * STEP > 1);
  let result;
  for (let n = 1; !result && n <= 1500; n++) {
    result = sim.advance();
    if (n === releases[0]) {
      const position = sim.dice[0].position;
      assert.ok(position.y > RIM_HEIGHT + 7.8);
      assert.ok(Math.hypot(position.x,position.z) < RIM_RADIUS);
    }
  }
  assert.ok(result);
  // This launch can bounce out again. Recovery must still yield a readable throw.
  if (!result.faces) {
    sim.toss();
    result = undefined;
    for (let n = 0; !result && n < 1500; n++) result = sim.advance();
  }
  assert.equal(result?.faces?.length, 3);
});

test('the grip pauses above the rim and each die falls immediately when released', () => {
  const clearances = [];
  for (let roll = 0; roll < 12; roll++) {
    let seed = (928517 + Math.imul(roll, 2654435761)) >>> 0;
    const sim = createSimulation(() => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32));
    assert.ok(sim.prepareGrip(() => {}));
    sim.turnInGrip(() => {});
    const releases = sim.toss();
    const first = Math.min(...releases);
    const pause = first - Math.round(0.065 / STEP);
    const previousY = sim.dice.map(die => die.position.y);
    const until = Math.max(...releases) + Math.round(0.08 / STEP);
    for (let n = 1; n <= until; n++) {
      sim.advance();
      sim.dice.forEach((die, i) => {
        if (n === pause) {
          assert.ok(die.velocity.length() < 0.45, 'stilled in the grip');
          assert.ok(die.position.y > RIM_HEIGHT + 1.2, 'held above the rim');
        }
        if (n === releases[i]) clearances.push((die.position.y - RIM_HEIGHT) * 4.5);
        if (n >= releases[i]) {
          assert.ok(die.position.y < previousY[i], 'no upward launch during free fall');
          assert.ok(die.velocity.y < 0);
        }
        previousY[i] = die.position.y;
      });
    }
  }
  clearances.sort((a, b) => a - b);
  const middle = clearances.length / 2;
  const median = (clearances[middle - 1] + clearances[middle]) / 2;
  assert.ok(Math.abs(median - 36.4) < 0.15, 'release clearance in cm: ' + median);
});

test('a resting die outside the rim leaves the stationary retrieval waypoint', () => {
  const sim = createSimulation(() => .5);
  sim.dice[0].position.set(RIM_RADIUS + 1.9, 5.3, 0);
  sim.dice[0].sleep();
  assert.ok(sim.prepareGrip(() => {}));
  assert.ok(sim.dice.every(b => Math.hypot(b.position.x, b.position.z) < 1.85));
});

test('a die caught immediately beneath the base can be gathered on the next throw', () => {
  const sim = createSimulation(() => .5);
  sim.dice[1].position.set(-.24, -.53, -.77);
  sim.dice[1].quaternion.set(0, 0, 0, 1);
  sim.dice[1].sleep();
  assert.ok(sim.prepareGrip(() => {}));
  assert.ok(sim.dice.every(b => b.position.y > 0));
});
