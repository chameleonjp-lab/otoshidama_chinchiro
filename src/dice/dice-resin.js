import { BufferGeometry, Float32BufferAttribute } from '../../vendor/three.module.min.js';
import { EDGE, SIDES } from './dice-physics.js';

export const PIPS={
  1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],
  4:[[-1,-1],[1,-1],[-1,1],[1,1]],5:[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],
  6:[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]
};
export const MATERIAL_FACES=[2,5,1,6,3,4].map(v=>SIDES.find(s=>s.value===v));
const cornerRadius=.105;
const spacing=.238;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

function pipAt(value,u,v){
  const radius=value===1?.148:.095;
  let dx=0,dy=0,near=Infinity;
  for(const [i,j] of PIPS[value]){
    const x=u-spacing*i,y=v-spacing*j,r=x*x+y*y;
    if(r<near){near=r;dx=x;dy=y;}
  }
  return {squared:near/(radius*radius),dx,dy,radius,depth:value===1?.062:.051};
}

// A rounded resin blank has six flat centres, cylindrical edges and spherical
// corners. The radial well and its analytic normal are part of that same surface.
export function resinMesh(divisions){
  const xyz=[],normals=[],uv=[],indices=[],ranges=[];
  MATERIAL_FACES.forEach((side,index)=>{
    const start=xyz.length/3,indexStart=indices.length;
    const [nx,ny,nz]=side.normal, [ux,uy,uz]=side.u, [vx,vy,vz]=side.v;
    const winding=(uy*vz-uz*vy)*nx+(uz*vx-ux*vz)*ny+(ux*vy-uy*vx)*nz>0;
    for(let j=0;j<=divisions;j++)for(let i=0;i<=divisions;i++){
      const u=i/divisions-.5,v=j/divisions-.5;
      const p=[nx*.5+ux*u+vx*v,ny*.5+uy*u+vy*v,nz*.5+uz*u+vz*v];
      const inner=.5-cornerRadius;
      const base=p.map(t=>clamp(t,-inner,inner)), offset=p.map((t,k)=>t-base[k]);
      const d=Math.hypot(...offset),n=offset.map(t=>t/d);
      for(let k=0;k<3;k++)p[k]=base[k]+cornerRadius*n[k];
      const well=pipAt(side.value,u,v);
      if(well.squared<1){
        const q=1-well.squared,depth=well.depth*q*q;
        const gradient=4*well.depth*q/(well.radius*well.radius);
        for(let k=0;k<3;k++){
          p[k]-=side.normal[k]*depth;
          n[k]=side.normal[k] - gradient*(well.dx*side.u[k]+well.dy*side.v[k]);
        }
      }
      const normalSize=Math.hypot(...n);
      xyz.push(...p.map(t=>EDGE*t));normals.push(...n.map(t=>t/normalSize));
      uv.push((index%3+i/divisions)/3,(Math.floor(index/3)+j/divisions)/2);
    }
    for(let y=0;y<divisions;y++)for(let x=0;x<divisions;x++){
      const a=start+y*(divisions+1)+x,b=a+1,c=a+divisions+1,d=c+1;
      if(winding)indices.push(a,b,c,b,d,c);
      else indices.push(a,c,b,b,c,d);
    }
    ranges.push({start:indexStart,count:indices.length-indexStart,value:side.value});
  });
  return {p:new Float32Array(xyz),n:new Float32Array(normals),uv:new Float32Array(uv),idx:new Uint32Array(indices),ranges};
}

export function threeResinGeometry(){
  const m=resinMesh(60), g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(m.p,3));
  g.setAttribute('normal',new Float32BufferAttribute(m.n,3));
  g.setAttribute('uv',new Float32BufferAttribute(m.uv,2));
  g.setIndex(Array.from(m.idx));g.computeBoundingSphere();
  g.userData.faceRanges=m.ranges;
  return g;
}

let cachedAtlas;
export function pigmentAtlas(){
  if(cachedAtlas)return cachedAtlas;
  const size=160,w=size*3,h=size*2,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d'),data=ctx.createImageData(w,h),dots=new Uint8Array(w*h);
  const bases=[[244,238,225],[36,33,39],[181,32,29]];
  for(const [index,side] of MATERIAL_FACES.entries()){
    const col=(index%3)*size,row=(1-Math.floor(index/3))*size;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=(x+.5)/size-.5,v=.5-(y+.5)/size,well=pipAt(side.value,u,v),radius=Math.sqrt(well.squared);
      const pigment=clamp((.89-radius)*35+.5,0,1);
      const wall=clamp(1-Math.abs(radius-.95)*13,0,1);
      const grain=.7*Math.sin(x*13.271+y*41.07)*Math.cos(x*27.1-y*.48);
      const k=(row+y)*w+col+x, paint=side.value===1?bases[2]:bases[1];
      for(let c=0;c<3;c++){
        const resin=bases[0][c]-wall*13+grain;
        const cavityLight=1-.17*clamp(1-well.squared,0,1);
        data.data[k*4+c]=Math.round((resin+(paint[c]-resin)*pigment)*cavityLight);
      }
      data.data[k*4+3]=255;
      const dotRow=Math.floor((v+.5)*17),px=((u+.5)*17+(dotRow%2)*.5)%1-.5,py=((v+.5)*17)%1-.5;
      dots[k]=Math.round(255*clamp((.235-Math.hypot(px,py))/.09,0,1)*(1-pigment));
    }
  }
  ctx.putImageData(data,0,0);cachedAtlas={canvas,w,h,pixels:data.data,dots};return cachedAtlas;
}
