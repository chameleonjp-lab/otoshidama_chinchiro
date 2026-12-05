import { EDGE } from './dice-physics.js';
import { bowlOutline, lipRadius } from './bowl-art.js';

const radians = degrees => degrees * Math.PI / 180;
const blend = (a, b, t) => a + (b - a) * t;
const flightPitch = 48;
const dieRadius = EDGE * Math.sqrt(3) / 2;

export function createThrowCamera(camera) {
  let pose = {pitch:42, x:0, y:1.25, z:0, zoom:1};
  let motion = null;

  function apply() {
    const a = radians(pose.pitch);
    camera.position.set(pose.x, pose.y + 20 * Math.sin(a), pose.z + 20 * Math.cos(a));
    camera.lookAt(pose.x, pose.y, pose.z);
    camera.updateMatrixWorld();
    camera.zoom = pose.zoom;
    camera.updateProjectionMatrix();
  }
  function move(to, duration) {
    motion = {from: {...pose}, to, elapsed:0, duration};
  }
  function advance(dt) {
    if (!motion) return true;
    motion.elapsed = Math.min(motion.elapsed + dt, motion.duration);
    const t = motion.elapsed / motion.duration;
    const eased = t*t*t*(10 + t*(-15 + 6*t));
    for (const key of Object.keys(pose)) pose[key] = blend(motion.from[key], motion.to[key], eased);
    apply();
    if (t === 1) motion = null;
    return !motion;
  }

  function beginThrow(frames) {
    const angle = radians(flightPitch);
    const cosine = Math.cos(angle), sine = Math.sin(angle);
    // Include the near lip and the base as well as the highest point of this
    // particular pickup. The shorter viewport axis works after rotation too.
    let leftRight = lipRadius;
    let low = Infinity, high = -Infinity;
    for (const [radius, height] of bowlOutline) {
      low = Math.min(low, height*cosine - radius*sine);
      high = Math.max(high, height*cosine + radius*sine);
    }
    for (const frame of frames) {
      for (let i = 0; i < frame.length; i += 10) {
        const vertical = frame[i+1]*cosine - frame[i+2]*sine;
        leftRight = Math.max(leftRight, Math.abs(frame[i]) + dieRadius);
        low = Math.min(low, vertical - dieRadius);
        high = Math.max(high, vertical + dieRadius);
      }
    }
    const span = Math.min(camera.right, camera.top);
    const zoom = .92 * span / Math.max(leftRight, (high-low)/2);
    move({pitch:flightPitch, x:0, y:(high+low)/(2*cosine), z:0, zoom}, .65);
  }

  function rest(degrees, dice) {
    const positions = dice.map(die => die.position);
    const middle = axis => {
      const values = positions.map(p => p[axis]);
      return (Math.min(...values) + Math.max(...values)) / 2;
    };
    const x = middle('x'), y = middle('y'), z = middle('z');
    const angle = radians(degrees);
    // Leave room for the last fraction of an edge while the dice settle.
    let extent = 0;
    for (const p of positions) {
      const vertical = (p.y-y)*Math.cos(angle) - (p.z-z)*Math.sin(angle);
      extent = Math.max(extent, Math.abs(p.x-x), Math.abs(vertical));
    }
    const zoom = Math.min(3.6, .89*Math.min(camera.right,camera.top)/(extent + dieRadius + .8*EDGE));
    move({pitch:degrees, x, y, z, zoom}, .76);
  }

  apply();
  return {beginThrow, rest, advance};
}
