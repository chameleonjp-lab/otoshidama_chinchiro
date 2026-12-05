import { Vector3 } from '../../vendor/three.module.min.js';
import { EDGE } from './dice-physics.js';

const radians=degrees=>degrees*Math.PI/180;
const smooth=t=>t*t*t*(t*(t*6-15)+10);
const blend=(a,b,t)=>a+(b-a)*t;
const corner=new Vector3();

export function createThrowCamera(camera){
  let pitch=42,target=1.05,zoom=1,motion=null;
  let flightLimit=1,guard=1,lastExtent=null;
  function apply(){
    const a=radians(pitch);
    camera.position.set(0,target+12*Math.sin(a),12*Math.cos(a));
    camera.lookAt(0,target,0);camera.updateMatrixWorld();
    camera.zoom=zoom;camera.updateProjectionMatrix();
  }
  apply();
  function begin(degrees,toZoom=1){
    const toTarget=blend(1.05,2.04,Math.max(0,Math.min(1,(degrees-42)/23)));
    const delta=Math.abs(degrees-pitch);
    const duration=Math.max(delta>.005?Math.max(.26,Math.min(.68,.18+.021*delta)):0,
      Math.abs(zoom-toZoom)>.0005?Math.max(.26,2.2*Math.abs(zoom-toZoom)):0);
    motion={from:pitch,to:degrees,fromTarget:target,toTarget,fromZoom:zoom,toZoom,elapsed:0,duration};
    flightLimit=1;guard=zoom;lastExtent=null;
  }
  // Use the already-recorded flight to widen the frame during pickup. Enclose
  // each rotating die in a sphere so its face orientation cannot change the crop.
  function beginThrow(frames) {
    const a=radians(65), radius=EDGE*Math.sqrt(3)/2;
    let extent=.001;
    for(const frame of frames) {
      for(let i=0;i<frame.length;i+=10) {
        const vertical=(frame[i+1]-2.04)*Math.cos(a)-frame[i+2]*Math.sin(a);
        extent=Math.max(extent,(Math.abs(frame[i])+radius)/camera.right,
          (Math.abs(vertical)+radius)/camera.top);
      }
    }
    begin(65,Math.min(1,.965/extent));
  }
  function advance(dt,bodies,anticipate=false){
    if(motion){
      motion.elapsed=Math.min(motion.duration,motion.elapsed+dt);
      const t=motion.duration?smooth(motion.elapsed/motion.duration):1;
      pitch=blend(motion.from,motion.to,t);target=blend(motion.fromTarget,motion.toTarget,t);
      zoom=blend(motion.fromZoom,motion.toZoom,t);
      if(motion.elapsed>=motion.duration)motion=null;
    }
    apply();
    if(anticipate){
      let extent=0;
      for(const body of bodies)for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
        corner.set(x,y,z).multiplyScalar(EDGE/2).applyQuaternion(body.quaternion).add(body.position).project(camera);
        extent=Math.max(extent,Math.abs(corner.x)/zoom,Math.abs(corner.y)/zoom);
      }
      // Anticipate only a moving boundary that is already nearing the frame.
      // Predicting velocity through the ceramic wall would widen ordinary rolls.
      const growth=lastExtent===null||dt===0?0:Math.max(0,Math.min(2.4,(extent-lastExtent)/dt));
      lastExtent=extent;
      if(extent>.87)flightLimit=Math.min(flightLimit,.958/(extent+.080*growth));
      const change=(flightLimit-guard)*(1-Math.exp(-dt/.065));
      guard+=Math.max(-.86*dt,change);
      // The higher pickup can reach the border before the eased zoom catches up.
      if(extent>0)guard=Math.min(guard,.965/extent);
      zoom=Math.min(zoom,guard);apply();
    }
    return motion===null;
  }
  function rest(degrees,bodies){
    // Find a final crop at the reading pitch without displaying this trial pose.
    const previous=[pitch,target,zoom];
    pitch=degrees;target=2.04;zoom=1;apply();
    let extent=0;
    for(const body of bodies)for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
      corner.set(x,y,z).multiplyScalar(EDGE/2).applyQuaternion(body.quaternion).add(body.position).project(camera);
      extent=Math.max(extent,Math.abs(corner.x),Math.abs(corner.y));
    }
    [pitch,target,zoom]=previous;apply();
    begin(degrees,Math.min(1,.965/Math.max(.01,extent)));
  }
  return {begin,beginThrow,advance,rest};
}
