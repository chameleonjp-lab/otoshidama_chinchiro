import test from 'node:test';
import assert from 'node:assert/strict';
import {createSimulation, EDGE, RIM_RADIUS} from '../src/dice/dice-physics.js';

test('64 throws roll and rebound more after hitting the mortar', () => {
  assert.ok(Math.abs(EDGE / (2*RIM_RADIUS) - .0825) < .0001);
  const turns = [];
  let bounces = 0;
  let invalid = 0;
  for (let roll = 0; roll < 64; roll++) {
    let seed = (928517 + Math.imul(roll, 2654435761)) >>> 0;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32);
    const simulation = createSimulation(random);
    assert.ok(simulation.prepareGrip(() => {}));
    simulation.turnInGrip(() => {});
    const releases = simulation.toss();
    const traces = simulation.dice.map(die => ({
      previous: die.quaternion.clone(), hit: false, airborne: false, base: 0, rotation: 0
    }));
    let result;
    for (let step = 1; !result && step < 2000; step++) {
      result = simulation.advance();
      simulation.dice.forEach((die, index) => {
        const trace = traces[index];
        const q = die.quaternion, p = trace.previous;
        if (step >= releases[index]) {
          const touching = die.world.contacts.some(c =>
            (c.bi === die && c.bj.mass === 0) || (c.bj === die && c.bi.mass === 0));
          if (touching) {
            trace.hit = true;
            trace.airborne = false;
            trace.base = die.position.y;
          } else if (trace.hit && !trace.airborne && die.position.y > trace.base + EDGE*.15) {
            trace.airborne = true;
            bounces++;
          }
          if (trace.hit) {
            const dot = Math.abs(q.x*p.x + q.y*p.y + q.z*p.z + q.w*p.w);
            trace.rotation += 2*Math.acos(Math.min(1,dot));
          }
        }
        p.copy(q);
      });
    }
    assert.ok(result, 'throw finishes within the recorded trajectory');
    if (!result.faces) invalid++;
    for (const trace of traces) turns.push(trace.rotation / (2*Math.PI));
  }
  turns.sort((a,b) => a-b);
  const mid = turns.length / 2;
  const median = (turns[mid-1]+turns[mid])/2;
  // The previous release measured 0.647 turns and 0.77 rebounds per die.
  assert.ok(median > 1.25, 'median rotations: '+median);
  assert.ok(bounces / turns.length > 1.25, 'mean rebounds: '+bounces/turns.length);
  assert.ok(invalid <= 8, 'invalid throws out of 64: '+invalid);
});
