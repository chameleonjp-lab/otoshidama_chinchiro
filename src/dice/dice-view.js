import { Box3, Quaternion, Ray, Vector3 } from '../../vendor/three.module.min.js';
import { EDGE, RIM_HEIGHT, RIM_RADIUS, SIDES } from './dice-physics.js';

const box = new Box3(new Vector3().setScalar(-EDGE/2), new Vector3().setScalar(EDGE/2));
const samples = [-.44, 0, .44];
const ray = new Ray(), localPoint = new Vector3(), localDirection = new Vector3(), hit = new Vector3();

export function visiblePitch(dice, faces) {
  const blockers = dice.map(body => ({
    center: new Vector3().copy(body.position),
    inverse: new Quaternion().copy(body.quaternion).invert()
  }));
  const topPoints = dice.map((body,index) => {
    const face = SIDES.find(side => side.value === faces[index]);
    const normal = new Vector3(...face.normal).multiplyScalar(EDGE/2);
    const u = new Vector3(...face.u), v = new Vector3(...face.v);
    const top = [];
    for(const a of samples)for(const b of samples) {
      const point = normal.clone().addScaledVector(u,EDGE*a).addScaledVector(v,EDGE*b)
        .applyQuaternion(body.quaternion).add(body.position);
      top.push(point);
    }
    return top;
  });
  for(const degree of [86,89.5,80,72,65]) {
    const pitch = degree * Math.PI/180;
    const direction = new Vector3(0,Math.sin(pitch),Math.cos(pitch));
    const clear = topPoints.every((points,index) => points.every(point => {
      const rimZ = point.z + Math.max(0,RIM_HEIGHT-point.y)*direction.z/direction.y;
      if(Math.hypot(point.x,rimZ) >= RIM_RADIUS-.025)return false;
      return blockers.every((blocker,j) => {
        if(index===j)return true;
        localPoint.copy(point).addScaledVector(direction,.002).sub(blocker.center).applyQuaternion(blocker.inverse);
        localDirection.copy(direction).applyQuaternion(blocker.inverse);
        return ray.set(localPoint,localDirection).intersectBox(box,hit)===null;
      });
    }));
    if(clear)return degree;
  }
  return null;
}
