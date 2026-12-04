import { Quaternion, Vector3 } from '../../vendor/three.module.min.js';
import { EDGE } from './dice-physics.js';

function hull(points) {
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function side(ordered){const lines=[];for(const p of ordered){
    while(lines.length>1 && turn(lines.at(-2),lines.at(-1),p)<=0)lines.pop();
    lines.push(p);
  }lines.pop();return lines;}
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  return [...side(points),...side([...points].reverse())];
}
export function createGlow(container,camera,dice) {
  const canvas=document.createElement('canvas');
  Object.assign(canvas.style,{display:'none',position:'absolute',inset:'0',pointerEvents:'none',width:'100%',height:'100%'});
  canvas.setAttribute('aria-hidden','true');container.append(canvas);
  const ctx=canvas.getContext('2d');
  let active=null, handle=0, width=1,height=1;
  function clear(){
    if(handle)cancelAnimationFrame(handle);
    handle=0;
    const last=active;active=null;canvas.style.display='none';
    if(last)last.done();
  }
  function resize(w,h,ratio){
    width=w;height=h;canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
  }
  function frame(now) {
    handle=0;if(!active)return;
    if(now>=active.end){clear();return;}
    ctx.clearRect(0,0,width,height);
    const remaining=(active.end-now)/(active.end-active.start);
    const intensity=Math.min(1,remaining*5);
    for(const index of active.indices){
      const body=dice[index],rot=new Quaternion().copy(body.quaternion),points=[];
      for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
        const p=new Vector3(x,y,z).multiplyScalar(EDGE*.56).applyQuaternion(rot).add(body.position).project(camera);
        points.push([(p.x+1)*width/2,(1-p.y)*height/2]);
      }
      const polygon=hull(points);
      ctx.beginPath();polygon.forEach(([x,y],i)=>{if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.closePath();
      ctx.lineJoin='round';ctx.globalAlpha=intensity;ctx.lineWidth=3+Math.sin(now/95)*.55;
      ctx.shadowBlur=9;ctx.shadowColor='#ffd223';ctx.strokeStyle='#ffe352';ctx.stroke();
      ctx.shadowBlur=0;ctx.lineWidth=1.1;ctx.strokeStyle='#fffbe6';ctx.stroke();
    }
    ctx.globalAlpha=1;handle=requestAnimationFrame(frame);
  }
  function highlight(indices,durationMs=850) {
    clear();
    const ids=[...new Set(indices||[])].filter(i=>Number.isInteger(i)&&i>=0&&i<dice.length);
    const duration=Number(durationMs);
    if(!ids.length||!(duration>0&&Number.isFinite(duration)))return Promise.resolve();
    return new Promise(done=>{
      const start=performance.now();active={indices:ids,start,end:start+duration,done};
      canvas.style.display='block';frame(start);
    });
  }
  return {highlight,clear,resize};
}
