import { PROFILE,RIM_RADIUS,RIM_HEIGHT } from './dice-physics.js';

const TAU=Math.PI*2;
export const lipRadius=RIM_RADIUS+.13;
const footProfile=[[.02,-.41],[1.18,-.41],[1.34,-.34],[1.40,-.18]];
const outerProfile=[footProfile.at(-1),...PROFILE.map(([r,y])=>[r+.13,y-.13])];

// The silhouette includes the widest lower rim as well as the foot.
export const bowlOutline = [...footProfile, ...outerProfile.slice(1), [lipRadius,RIM_HEIGHT+.08]];

function lacquer(inner) {
  const tile=document.createElement('canvas');tile.width=768;tile.height=208;
  const ctx=tile.getContext('2d'),w=tile.width,h=tile.height;
  const field=(u,v)=> {
    const bright=inner ? .70*Math.pow(Math.max(0,Math.cos((u-.82)*TAU)),2) : .68*Math.pow(Math.max(0,Math.cos((u-.34)*TAU)),3);
    const streak=.17*Math.cos((u*4-v*.15)*TAU) + .13*Math.cos((u*8+v*.07)*TAU);
    return Math.max(0,Math.min(1,(.16+bright+streak)*(inner ? .82+.33*v : .89+.1*v)));
  };
  const pixels=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const v=y/h, val=field(x/w,v), fade=inner ? Math.min(1,Math.max(0,(v-.55)/.45)) : 0;
    const q=Math.round((7+42*val)*(1-fade)+28*fade);
    const i=(y*w+x)*4;pixels.data[i]=q+2;pixels.data[i+1]=q+1;pixels.data[i+2]=q+6;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  ctx.fillStyle='#08080b';
  for(let y=0,j=0;y<h;y+=6,j++)for(let x=(j%2)*3;x<w;x+=6){
    const lum=field(x/w,y/h);
    if(lum<.24)continue;
    const r=(.65+2.0*Math.sin(Math.min(1,lum)*Math.PI*.83))*(inner ? Math.min(1,Math.max(0,(1-y/h)*4.3)) : 1);
    if(r<.2)continue;
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  }
  function patch(points,color) {
    ctx.beginPath();points.forEach(([u,v],i)=>{if(i)ctx.lineTo(w*u,h*v);else ctx.moveTo(w*u,h*v)});
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  if(inner){
    patch([[.841,.016],[.883,.022],[.881,.107],[.870,.34],[.851,.63],[.840,.78],[.835,.75],[.840,.52]],'#c0b0a7');
    patch([[.858,.022],[.872,.027],[.872,.095],[.862,.26],[.853,.37],[.855,.20]],'#fff4de');
    patch([[.834,.83],[.843,.79],[.839,.89],[.828,.95]],'#dcd2cb');
    patch([[.54,.045],[.576,.025],[.59,.18],[.588,.41],[.571,.53],[.553,.26]],'#29272d');
    patch([[.961,.08],[.972,.12],[.992,.43],[.982,.57]],'#4b4247');
  }else{
    patch([[.337,.019],[.365,.017],[.378,.12],[.390,.27],[.403,.49],[.397,.55],[.378,.42],[.358,.23]],'#998980');
    patch([[.353,.030],[.361,.035],[.369,.10],[.369,.145]],'#f2e5d8');
    patch([[.09,.02],[.105,.02],[.092,.33],[.074,.50]],'#302d33');
  }
  return tile;
}
function plain(color){const c=document.createElement('canvas');c.width=c.height=2;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,2,2);return c;}
function surface(profile,tex) {
  const count=72,vertices=[],indices=[];
  const low=Math.min(...profile.map(p=>p[1])),high=Math.max(...profile.map(p=>p[1]));
  for(let i=0;i<=count;i++){
    const u=i/count,phi=u*TAU;
    for(const [r,y] of profile)vertices.push([r*Math.cos(phi),y,r*Math.sin(phi),u,(y-low)/(high-low||1)]);
  }
  const stride=profile.length;
  for(let i=0;i<count;i++)for(let j=0;j<stride-1;j++){
    const k=i*stride+j;
    indices.push(k,k+1,k+stride,k+stride,k+1,k+stride+1);
  }
  return {vertices,indices,tex};
}
let surfaces;
export function bowlSurfaces(){
  if(surfaces)return surfaces;
  const H=RIM_HEIGHT, R=RIM_RADIUS;
  surfaces=[
    surface(footProfile,plain('#131215')),
    surface(outerProfile,lacquer(false)),
    surface([outerProfile.at(-1),[lipRadius,H+.02],[R+.095,H+.07]],plain('#151417')),
    surface([[R+.095,H+.07],[R+.055,H+.08],[R+.025,H+.065]],plain('#bcb4a7')),
    surface([[R+.025,H+.065],[R,H]],plain('#282329')),
    surface(PROFILE,lacquer(true)),
    surface([[.001,0],[PROFILE[0][0],0]],plain('#1e1d22'))
  ];
  return surfaces;
}
