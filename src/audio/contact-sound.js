// Use simulated time so contacts in the same animation frame keep their order.
export function trackContactSounds(world,dice,shell,radius,emit) {
  const states=new Map(dice.map(b=>[b,{phase:0,normal:null,lastHit:-1,lastContact:-1,corner:null}]));
  const pairs=new Map();
  let elapsed=0;
  for(const die of dice)die.addEventListener('collide',({body:other,contact})=>{
    if(other!==shell && die.id>other.id)return;
    const speed=contact.getImpactVelocityAlongNormal();
    const key=other===shell?die.id:die.id+'-'+other.id;
    if(speed<1.65 || elapsed-(pairs.get(key)??-1)<.026)return;
    pairs.set(key,elapsed);
    const kind=other!==shell?'dice':Math.abs(contact.ni.y)<.76?'wall':'base';
    states.get(die).lastHit=elapsed;
    emit(Math.min(1,speed/50),kind,die.position.x/radius,elapsed);
  });
  function reset() {
    elapsed=0;pairs.clear();
    for(const state of states.values()){state.phase=0;state.normal=null;state.lastHit=-1;state.lastContact=-1;state.corner=null;}
  }
  function step(dt) {
    elapsed+=dt;
    for(const state of states.values())state.normal=null;
    for(const c of world.contacts) {
      const state=c.bi===shell?states.get(c.bj):c.bj===shell?states.get(c.bi):null;
      if(state && c.enabled && (!state.normal || Math.abs(c.ni.y)>Math.abs(state.normal.y)))state.normal=c.ni;
    }
    for(const [die,state] of states) {
      const n=state.normal;
      if(!n) {
        if(elapsed-state.lastContact>.09){state.phase=0;state.corner=null;}
        continue;
      }
      state.lastContact=elapsed;
      // Only rotation across the contact plane tips a cube onto the next edge.
      const w=die.angularVelocity, dot=w.x*n.x+w.y*n.y+w.z*n.z;
      const angular=Math.hypot(w.x-dot*n.x,w.y-dot*n.y,w.z-dot*n.z);
      // Contact normals point away from either solver body. Orient them
      // toward the die, then find which local corner is against the bowl.
      let nx=n.x,ny=n.y,nz=n.z;
      if(ny<-.05 || (Math.abs(ny)<=.05 && nx*die.position.x+nz*die.position.z>0)){nx=-nx;ny=-ny;nz=-nz;}
      const q=die.quaternion;
      const tx=2*(-q.y*nz+q.z*ny), ty=2*(-q.z*nx+q.x*nz), tz=2*(-q.x*ny+q.y*nx);
      const local=[nx+q.w*tx-q.y*tz+q.z*ty,ny+q.w*ty-q.z*tx+q.x*tz,nz+q.w*tz-q.x*ty+q.y*tx];
      let corner=state.corner??0;
      for(let axis=0;axis<3;axis++) {
        if(local[axis]>.14)corner|=1<<axis;
        else if(local[axis]<-.14)corner&=~(1<<axis);
      }
      const tipped=state.corner!==null && corner!==state.corner;
      state.corner=corner;
      if(angular<1.25)continue;
      state.phase+=angular*dt;
      if(!tipped && state.phase<Math.PI/2)continue;
      state.phase=0;
      if(elapsed-state.lastHit<.024)continue;
      const energy=Math.min(.85,angular/35);
      state.lastHit=elapsed;
      emit(energy,'roll',die.position.x/radius,elapsed);
    }
  }
  return {reset,step};
}
