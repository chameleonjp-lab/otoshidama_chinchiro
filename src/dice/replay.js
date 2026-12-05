import { Quaternion } from '../../vendor/three.module.min.js';
import { drawFairFaces, gripOrientation } from './fair-faces.js';
import { EDGE, STEP } from './dice-physics.js';
import { visiblePitch } from './dice-view.js';

function captureFrame(dice) {
  // Each die contributes its position, orientation and linear velocity.
  const frame = new Float32Array(dice.length * 10);
  dice.forEach(({ position, quaternion, velocity }, index) => {
    frame.set([
      position.x, position.y, position.z,
      quaternion.x, quaternion.y, quaternion.z, quaternion.w,
      velocity.x, velocity.y, velocity.z
    ], index * 10);
  });
  return frame;
}

function showFrame(display, frame) {
  display.forEach((die, index) => {
    const offset = index * 10;
    die.position.fromArray(frame, offset);
    die.quaternion.fromArray(frame, offset + 3);
    die.velocity.fromArray(frame, offset + 7);
  });
}

// Walk backwards from rest. A brief pause at the top of a bounce must not
// trigger a close-up if any die later leaves this final neighbourhood.
function readingStart(frames, lastRelease) {
  const final = frames.at(-1);
  for (let step = frames.length-1; step > lastRelease; step--) {
    const frame = frames[step], prior = frames[step-1];
    for (let i = 0; i < frame.length; i += 10) {
      const distance = Math.hypot(frame[i]-final[i],frame[i+1]-final[i+1],frame[i+2]-final[i+2]);
      const speed = Math.hypot(frame[i+7],frame[i+8],frame[i+9]);
      const dot = frame[i+3]*prior[i+3] + frame[i+4]*prior[i+4] +
        frame[i+5]*prior[i+5] + frame[i+6]*prior[i+6];
      if (distance > EDGE*.8 || speed > EDGE*9 || Math.abs(dot) < Math.cos(10*STEP/2)) {
        return Math.min(step+1, frames.length-1);
      }
    }
  }
  return lastRelease+1;
}

export function createDiceReplay(onImpact, drawFaces = drawFairFaces) {
  let impacts = null;
  let simulationStep = 0;
  let timeScale = 1;

  function onContact(strength, kind, pan, time) {
    if (impacts) {
      impacts.push({ step: simulationStep, strength, kind, pan });
    } else {
      onImpact?.(strength, kind, pan, time);
    }
  }

  function setTimeScale(value) {
    timeScale = Math.max(0, Math.min(2, Number(value)));
  }

  function record(simulation, previous) {
    const recordedImpacts = [];
    impacts = recordedImpacts;
    simulationStep = 0;
    try {
      const frames = [captureFrame(simulation.dice)];
      const capture = () => {
        simulationStep++;
        frames.push(captureFrame(simulation.dice));
      };
      const ready = simulation.prepareGrip(capture);
      const turnStart = simulationStep;
      if (ready) simulation.turnInGrip(capture);
      const turnEnd = simulationStep;
      if (!ready) {
        return { result: { faces: null }, angle: 65, frames, releaseSteps: [], recordedImpacts,
          turnStart, turnEnd, offsets: previous };
      }
      const releaseSteps = simulation.toss().map(n => n + turnEnd);
      let result;
      while (!result && simulationStep - turnEnd < 2400) {
        simulationStep++;
        result = simulation.advance();
        frames.push(captureFrame(simulation.dice));
      }
      result ??= { faces: null };
      const angle = result.faces ? visiblePitch(simulation.dice, result.faces) : 65;
      let offsets = previous;
      // Cup exits, tilted dice and blocked top faces are determined using
      // unnumbered geometry before any fair result is requested.
      if (result.faces && angle !== null) {
        const faces = drawFaces();
        offsets = faces.map((face, i) => gripOrientation(face, result.faces[i], previous[i]));
        result = { faces };
      } else {
        result = { faces: null };
      }
      return { result, angle: angle ?? 65, frames, releaseSteps, recordedImpacts, turnStart, turnEnd, offsets };
    } finally {
      impacts = null;
    }
  }

  function player({ simulation, display, framing, canvas, glow, draw }) {
    let inFlight = null;
    let previous = display.map(() => new Quaternion());
    const grip = new Quaternion();
    return function roll(hooks = {}) {
      if (inFlight) return inFlight;
      glow.clear();
      timeScale = 1;
      const { result, angle, frames, releaseSteps, recordedImpacts, turnStart, turnEnd, offsets } = record(simulation, previous);
      const firstRelease = Math.min(...releaseSteps);
      const lastRelease = releaseSteps.length ? Math.max(...releaseSteps) : Infinity;
      const readStep = result.faces ? readingStart(frames, lastRelease) : Infinity;
      framing.beginThrow(frames);
      canvas.setAttribute('aria-label', '3個のサイコロを振っています');

      async function play() {
        if (hooks.onBeforeThrow) {
          try { await hooks.onBeforeThrow(result); } catch {}
        }

        return new Promise((resolve, reject) => {
          let last = null;
          let launched = false;
          let airborne = false;
          let playStep = 0;
          let nextImpact = 0;
          let opening = true;
          let reading = false;
          let settled = false;
          let readTime = 0;
          const lastStep = frames.length - 1;

          function frame(now) {
            try {
              const elapsed = last === null ? 0 : Math.max(0, (now - last) / 1000);
              const dt = Math.min(elapsed, 0.04);
              last = now;
              if (opening) {
                opening = !framing.advance(dt * timeScale);
                draw();
              } else if (settled) {
                const ready = framing.advance(dt * timeScale);
                draw();
                if (ready) {
                  if (readTime === 0) canvas.setAttribute('aria-label', result.faces ? '出た目 ' + result.faces.join('、') : '振り直し');
                  // Let the player read all three faces before the role banner covers the bowl.
                  readTime += dt * timeScale;
                  if (!result.faces || readTime >= .8) {
                    previous = offsets;
                    resolve(result);
                    return;
                  }
                }
              } else {
                playStep += dt * timeScale / STEP;
                const index = Math.min(lastStep, Math.floor(playStep));
                if (!launched && index >= firstRelease) {
                  launched = true;
                  try { hooks.onLaunch?.(result); } catch {}
                }
                if (!airborne && index >= lastRelease) {
                  airborne = true;
                  try { hooks.onMidAir?.(result); } catch {}
                }
                while (nextImpact < recordedImpacts.length && recordedImpacts[nextImpact].step <= index) {
                  const { strength, kind, pan } = recordedImpacts[nextImpact++];
                  if (timeScale > 0.05) onImpact?.(strength, kind, pan);
                }
                showFrame(display, frames[index]);
                const t = index <= turnStart ? 0 : index >= turnEnd ? 1 : (index - turnStart) / (turnEnd - turnStart);
                const eased = t * t * t * (10 + t * (-15 + 6 * t));
                display.forEach((die, i) => {
                  grip.slerpQuaternions(previous[i], offsets[i], eased);
                  die.quaternion.multiply(grip);
                });
                if (!reading && index >= readStep) {
                  framing.rest(angle, simulation.dice);
                  reading = true;
                }
                settled = index >= lastStep;
                framing.advance(dt * timeScale);
                draw();
              }
              requestAnimationFrame(frame);
            } catch (error) {
              timeScale = 1;
              reject(error);
            }
          }
          requestAnimationFrame(frame);
        });
      }
      inFlight = play().finally(() => { inFlight = null; });
      return inFlight;
    };
  }
  return { onContact, setTimeScale, player };
}
