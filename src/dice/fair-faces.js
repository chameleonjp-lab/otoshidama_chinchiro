import { Quaternion, Vector3 } from '../../vendor/three.module.min.js';
import { SIDES } from './dice-physics.js';

const normals = new Map(SIDES.map(({ value, normal }) => [value, new Vector3(...normal)]));
const cubeTurns = [];
const up = normals.get(1);
for (const axis of normals.values()) {
  const tilt = new Quaternion().setFromUnitVectors(up, axis);
  for (let quarter = 0; quarter < 4; quarter++) {
    cubeTurns.push(new Quaternion().setFromAxisAngle(axis, quarter * Math.PI / 2).multiply(tilt));
  }
}

// Each accepted byte names exactly one ordered triple. The remaining 40
// values cause another byte to be read; they never map to a game result.
export function drawFairFaces(read = bytes => globalThis.crypto.getRandomValues(bytes)) {
  const bytes = new Uint8Array(1);
  do { read(bytes); } while (bytes[0] >= 216);
  const n = bytes[0];
  return [Math.floor(n / 36) + 1, Math.floor(n / 6) % 6 + 1, n % 6 + 1];
}

// Pick a rigid cube rotation, with the shortest turn from the previous grip.
// All four possibilities put the requested face on the same physical top.
export function gripOrientation(face, physicalTop, previous) {
  let best;
  let nearest = -1;
  const axis = new Vector3();
  for (const turn of cubeTurns) {
    if (axis.copy(normals.get(face)).applyQuaternion(turn).dot(normals.get(physicalTop)) < 0.9999) continue;
    const distanceScore = Math.abs(previous.dot(turn));
    if (distanceScore > nearest) {
      best = turn;
      nearest = distanceScore;
    }
  }
  return best.clone();
}
