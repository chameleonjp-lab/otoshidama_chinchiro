import { gripClearance, guideDie, planRetrieval } from './pickup.js';

// The ink outline fits inside a radius of 1.02 units. In this central region
// the entire sphere is clear of the base and sides, in any cube orientation.
const radius = 1.02;
const orders = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];

function clearToTurn(dice) {
  return dice.every(({ position: p }, i) =>
    p.y > radius + 0.06 && Math.hypot(p.x, p.z) < 1.85 &&
    dice.slice(i + 1).every(b => p.distanceSquared(b.position) > (2 * radius) ** 2)
  );
}

export function gatherForTurn(dice, world, step, rim, outside, capture) {
  const retrieval = planRetrieval(dice, rim, step, outside);
  for (const die of dice) die.wakeUp();
  function advance() {
    world.step(step);
    capture();
  }
  for (let n = 0; n < retrieval.steps; n++) {
    retrieval.stages.forEach((segments, index) => {
      let t = n;
      for (const segment of segments) {
        if (t < segment.endStep) {
          guideDie(dice[index], segment, t, step, world.gravity.y);
          break;
        }
        t -= segment.endStep;
      }
    });
    advance();
  }
  const angle = Math.atan2(dice[0].position.z, dice[0].position.x);
  const slots = dice.map((_, i) => {
    const a = angle + i * 2 * Math.PI / 3;
    return { x: 1.48 * Math.cos(a), y: 1.72, z: 1.48 * Math.sin(a) };
  });
  const cost = order => order.reduce((sum, slot, i) => sum + dice[i].position.distanceSquared(slots[slot]), 0);
  const order = orders.reduce((best, next) => cost(next) < cost(best) ? next : best);
  const endStep = Math.round(0.22 / step);
  const plans = dice.map((die, i) => ({
    start: die.position.clone(), target: slots[order[i]], endStep
  }));
  for (let n = 0; n < endStep + 120; n++) {
    plans.forEach((plan, i) => {
      if (n < endStep) guideDie(dice[i], plan, n, step, world.gravity.y);
      else {
        const body = dice[i];
        for (const axis of ['x', 'y', 'z']) {
          const acc = 180 * (plan.target[axis] - body.position[axis]) - 24 * body.velocity[axis];
          body.force[axis] += body.mass * (acc - (axis === 'y' ? world.gravity.y : 0));
          body.torque[axis] -= body.inertia[axis] * 24 * body.angularVelocity[axis];
        }
      }
    });
    advance();
    if (n >= endStep - 1 && clearToTurn(dice) && dice.every(b => b.velocity.length() < 1.6 && b.angularVelocity.length() < 3)) {
      return true;
    }
  }
  return false;
}

// While gripped, all three centres move upwards together. Their separations
// are constant and gravity is supported. A turn is complete before release.
export function liftInGrip(dice, step, rimHeight, capture) {
  const starts = dice.map(b => b.position.y);
  const meanY = starts.reduce((sum, y) => sum + y, 0) / starts.length;
  const rise = rimHeight + gripClearance - meanY;
  const steps = Math.round(0.32 / step);
  for (let n = 1; n <= steps; n++) {
    const t = n / steps;
    const ease = t * t * (3 - 2 * t);
    dice.forEach((body, i) => {
      body.position.y = starts[i] + rise * ease;
      body.velocity.set(0, rise * 6 * t * (1 - t) / (step * steps), 0);
      body.angularVelocity.setZero();
      body.aabbNeedsUpdate = true;
    });
    capture();
  }
}
