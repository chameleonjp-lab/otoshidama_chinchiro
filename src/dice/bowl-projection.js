import { Matrix4 } from '../../vendor/three.module.min.js';
import { bowlSurfaces, lipRadius } from './bowl-art.js';

const COLUMNS=640;
const X_LIMIT=lipRadius+.01;
const DX=2*X_LIMIT/COLUMNS;
let slices=null;

// The camera orbits about the horizontal X axis: a vertical slice of the bowl
// always stays in one screen column. Sample the real mesh and its ink textures
// once, then reproject the coloured line segments as that camera turns.
function prepareSlices(){
  if(slices)return slices;
  const byX=Array.from({length:COLUMNS},()=>[]);
  let colors=new Uint32Array(1<<20),used=0;
  const addColor=color=>{
    if(used===colors.length){const next=new Uint32Array(colors.length*2);next.set(colors);colors=next;}
    colors[used++]=color;
  };
  for(const {vertices,indices,tex} of bowlSurfaces()){
    const tw=tex.width,th=tex.height;
    const pixels=new Uint32Array(tex.getContext('2d').getImageData(0,0,tw,th).data.buffer);
    const sample=(u,v)=>{
      const x=Math.max(0,Math.min(tw-1,Math.floor(u*tw)));
      const y=Math.max(0,Math.min(th-1,Math.floor((1-v)*th)));
      return pixels[y*tw+x];
    };
    for(let i=0;i<indices.length;i+=3){
      const triangle=[vertices[indices[i]],vertices[indices[i+1]],vertices[indices[i+2]]];
      const low=Math.max(0,Math.ceil((Math.min(...triangle.map(p=>p[0]))+X_LIMIT)/DX-.5));
      const high=Math.min(COLUMNS-1,Math.floor((Math.max(...triangle.map(p=>p[0]))+X_LIMIT)/DX-.5));
      for(let col=low;col<=high;col++){
        const x=(col+.5)*DX-X_LIMIT,ends=[];
        for(let edge=0;edge<3;edge++){
          const a=triangle[edge],b=triangle[(edge+1)%3];
          if((a[0]<=x)===(b[0]<=x))continue;
          const t=(x-a[0])/(b[0]-a[0]);
          ends.push([1,2,3,4].map(k=>a[k]+t*(b[k]-a[k])));
        }
        if(ends.length!==2)continue;
        const [a,b]=ends,dy=b[0]-a[0],dz=b[1]-a[1];
        const samples=tw<=2?0:Math.max(1,Math.ceil(Math.hypot(dy,dz)*96));
        const offset=used;
        for(let k=0;k<=samples;k++){
          const t=samples?k/samples:0;
          addColor(sample(a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t));
        }
        byX[col].push(a[0],a[1],dy,dz,offset,samples);
      }
    }
  }
  slices={byX:byX.map(column=>new Float32Array(column)),colors:colors.subarray(0,used)};
  return slices;
}

export function createBowlProjector(){
  const {byX,colors}=prepareSlices();
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),matrix=new Matrix4();
  let frame, color, depth, width=0,height=0;
  function project(camera,w,h){
    if(w!==width||h!==height){
      width=w;height=h;canvas.width=w;canvas.height=h;
      frame=ctx.createImageData(w,h);color=new Uint32Array(frame.data.buffer);depth=new Float32Array(w*h);
    }
    depth.fill(Infinity);color.fill(0);
    const m=matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
    const xCenter=(1+m[12])*w*.5,xScale=m[0]*w*.5;
    const yCenter=(1-m[13])*h*.5, sy=-m[5]*h*.5,sz=-m[9]*h*.5;
    const zy=m[6],zz=m[10],zCenter=m[14];
    const minX=Math.max(0,Math.ceil(xCenter-X_LIMIT*xScale-.5));
    const maxX=Math.min(w-1,Math.floor(xCenter+X_LIMIT*xScale-.5));
    for(let x=minX;x<=maxX;x++){
      const col=Math.max(0,Math.min(COLUMNS-1,Math.floor(((x+.5-xCenter)/xScale+X_LIMIT)/DX)));
      const lines=byX[col];
      for(let k=0;k<lines.length;k+=6){
        const y=lines[k],z=lines[k+1],dy=lines[k+2],dz=lines[k+3],offset=lines[k+4],samples=lines[k+5];
        const ys=yCenter+sy*y+sz*z,span=sy*dy+sz*dz;
        if(Math.abs(span)<.00001)continue;
        const top=Math.max(0,Math.ceil(Math.min(ys,ys+span)-.5));
        const bottom=Math.min(h-1,Math.floor(Math.max(ys,ys+span)-.5));
        const dt=1/span, start=(top+.5-ys)*dt;
        const dZ=zy*dy+zz*dz,depthStep=dZ*dt,texStep=samples*dt;
        let fragmentZ=zCenter+zy*y+zz*z+dZ*start,texel=samples*start+.5;
        for(let row=top,index=row*w+x;row<=bottom;row++,index+=w){
          if(fragmentZ<depth[index]){
            depth[index]=fragmentZ;
            color[index]=colors[offset+Math.min(samples,Math.max(0,texel|0))];
          }
          fragmentZ+=depthStep;texel+=texStep;
        }
      }
    }
    ctx.putImageData(frame,0,0);
    return {canvas,depth};
  }
  return {project};
}
