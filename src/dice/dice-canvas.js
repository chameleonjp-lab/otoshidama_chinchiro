import { createBowlProjector } from './bowl-projection.js';
import { createSoftwareResin } from './dice-software.js';
import { Vector3 } from '../../vendor/three.module.min.js';
import { EDGE, RIM_RADIUS, RIM_HEIGHT } from './dice-physics.js';

const TAU = Math.PI * 2;
const THETA = 64;
const vector = new Vector3();
const ring = (radius, height, count=THETA, phase=0) => Array.from({length:count}, (_,i) => {
  const a = phase + i*TAU/count;
  return [radius*Math.cos(a),height,radius*Math.sin(a)];
});
export function createCanvasDiceView(canvas, camera, dice) {
  const resin=createSoftwareResin();
  const bowl=createBowlProjector();
  const ctx = canvas.getContext('2d');
  let width=1, height=1;
  function project(tuple) {
    const v=vector.fromArray(tuple).project(camera);
    return [(v.x+1)*width/2, (1-v.y)*height/2];
  }
  function path(points,close=true) {
    ctx.beginPath();points.forEach((p,i) => {
      const [x,y]=project(p);if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    });
    if(close)ctx.closePath();
  }
  function polygon(points,color,stroke,line=1) {
    path(points);ctx.fillStyle=color;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
  }
  let baked=null, bakedAt='';
  const shadow=ring(3.28,-.42).map(([x,y,z])=>[x+.57,y,z*.62-.14]);
  const mouth=ring(RIM_RADIUS,RIM_HEIGHT);
  function drawBowl(){
    const key=[width,height,camera.position.x,camera.position.y,camera.position.z,camera.zoom,canvas.width].join(',');
    if(key!==bakedAt){
      const scale=Math.min(1.6,canvas.width/width,720/width);
      baked=bowl.project(camera,Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)));bakedAt=key;
    }
    polygon(shadow,'rgba(10,8,13,.45)');ctx.drawImage(baked.canvas,0,0,width,height);
    ctx.save();path(mouth);ctx.clip();
    for(const die of dice){
      const r=Math.max(EDGE*.23,EDGE*.67-.05*Math.max(0,die.position.y-EDGE/2));
      polygon(ring(r,.012,20).map(([x,y,z])=>[x+die.position.x+.08,y,z+die.position.z+.07]),'rgba(8,7,11,.5)');
    }
    ctx.restore();
  }
  function resize(w,h,dpr){
    width=w;height=h;canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  function draw(){
    ctx.clearRect(0,0,width,height);ctx.lineJoin='round';drawBowl();
    const w=baked.canvas.width,h=baked.canvas.height;
    const {canvas:layer,extent:[x0,y0,x1,y1]}=resin.raster(dice,camera,w,h,baked.depth,true);
    if(x1>=x0){
      const bw=x1-x0+1,bh=y1-y0+1;
      ctx.drawImage(layer,x0,y0,bw,bh,x0*width/w,y0*height/h,bw*width/w,bh*height/h);
    }

  }
  return {draw,resize};
}
