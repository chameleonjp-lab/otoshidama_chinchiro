import { Matrix4, Quaternion, Vector3 } from '../../vendor/three.module.min.js';
import { pigmentAtlas, resinMesh } from './dice-resin.js';

const light=new Vector3(-.47,.77,.43).normalize();
const windowA=new Vector3(-.48,.79,.39).normalize();
const windowB=new Vector3(.48,.36,-.80).normalize();
const clamp01=t=>Math.min(1,Math.max(0,t));

// Draw the same sculpted blank, pigmented wells and ink in environments without
// WebGL. Reuse vertex buffers; shade only pixels covered by the three dice.
export function createSoftwareResin({detail=26}={}) {
  const mesh=resinMesh(detail),tex=pigmentAtlas(),vertexCount=mesh.p.length/3,stride=6;
  const vertex=new Float32Array(vertexCount*stride);
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const model=new Matrix4(), mvp=new Matrix4(), vp=new Matrix4(), rot=new Quaternion();
  const eye=new Vector3(),halfVector=new Vector3(),scale=new Vector3(1,1,1);
  let w=0,h=0,img,depth,owner,extent;

  function raster(dice,camera,width,height,bowlDepth,ink=true) {
    if(w!==width || h!==height){
      w=width;h=height;canvas.width=w;canvas.height=h;
      img=ctx.createImageData(w,h);depth=new Float32Array(w*h);owner=new Int8Array(w*h);
    }
    img.data.fill(0);depth.fill(Infinity);owner.fill(-1);extent=[w,h,-1,-1];
    camera.getWorldDirection(eye).negate();halfVector.copy(eye).add(light).normalize();
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    for(const [id,body] of dice.entries()){
      rot.copy(body.quaternion);model.compose(body.position,rot,scale);mvp.multiplyMatrices(vp,model);
      const T=mvp.elements,M=model.elements;
      for(let j=0;j<vertexCount;j++){
        const c=j*3,k=j*stride,x=mesh.p[c],y=mesh.p[c+1],z=mesh.p[c+2];
        vertex[k]=(1+T[0]*x+T[4]*y+T[8]*z+T[12])*w/2;
        vertex[k+1]=(1-T[1]*x-T[5]*y-T[9]*z-T[13])*h/2;
        vertex[k+2]=T[2]*x+T[6]*y+T[10]*z+T[14];
        const a=mesh.n[c],b=mesh.n[c+1],v=mesh.n[c+2];
        const nx=M[0]*a+M[4]*b+M[8]*v,ny=M[1]*a+M[5]*b+M[9]*v,nz=M[2]*a+M[6]*b+M[10]*v;
        const nl=nx*light.x+ny*light.y+nz*light.z;
        const nv=nx*eye.x+ny*eye.y+nz*eye.z;
        const rx=2*nv*nx-eye.x,ry=2*nv*ny-eye.y,rz=2*nv*nz-eye.z;
        const softbox=Math.max(0,rx*windowA.x+ry*windowA.y+rz*windowA.z);
        const strip=Math.max(0,rx*windowB.x+ry*windowB.y+rz*windowB.z);
        const nh=Math.max(0,nx*halfVector.x+ny*halfVector.y+nz*halfVector.z);
        const fresnel=Math.pow(1-clamp01(nv),4);
        vertex[k+3]=.665+.125*ny+.225*Math.max(0,nl);
        vertex[k+4]=6+4*ny+73*Math.pow(softbox,13)+66*Math.pow(strip,36)+48*Math.pow(nh,64)+14*fresnel;
        vertex[k+5]=clamp01((.75-nl)/.68);
      }
      for(let j=0;j<mesh.idx.length;j+=3) {
        const ia=mesh.idx[j],ib=mesh.idx[j+1],ic=mesh.idx[j+2];
        const a=ia*stride,b=ib*stride,c=ic*stride;
        const ax=vertex[a],ay=vertex[a+1],dx1=vertex[b]-ax,dy1=vertex[b+1]-ay,dx2=vertex[c]-ax,dy2=vertex[c+1]-ay;
        const det=dx1*dy2-dx2*dy1;
        if(det>=-.001)continue;
        const left=Math.max(0,Math.floor(Math.min(ax,vertex[b],vertex[c]))),right=Math.min(w-1,Math.ceil(Math.max(ax,vertex[b],vertex[c])));
        const top=Math.max(0,Math.floor(Math.min(ay,vertex[b+1],vertex[c+1]))),bottom=Math.min(h-1,Math.ceil(Math.max(ay,vertex[b+1],vertex[c+1])));
        for(let yy=top;yy<=bottom;yy++)for(let xx=left;xx<=right;xx++){
          const px=xx+.5-ax,py=yy+.5-ay,wb=(px*dy2-dx2*py)/det,wc=(dx1*py-px*dy1)/det,wa=1-wb-wc;
          if(wa<-.00001||wb<-.00001||wc<-.00001)continue;
          const index=yy*w+xx, zz=wa*vertex[a+2]+wb*vertex[b+2]+wc*vertex[c+2];
          if(zz>=depth[index] || (bowlDepth&&zz>=bowlDepth[index]))continue;
          const u=wa*mesh.uv[ia*2]+wb*mesh.uv[ib*2]+wc*mesh.uv[ic*2];
          const v=wa*mesh.uv[ia*2+1]+wb*mesh.uv[ib*2+1]+wc*mesh.uv[ic*2+1];
          const it=Math.max(0,Math.min(tex.h-1,Math.floor((1-v)*tex.h)))*tex.w+Math.max(0,Math.min(tex.w-1,Math.floor(u*tex.w)));
          let diffuse=wa*vertex[a+3]+wb*vertex[b+3]+wc*vertex[c+3];
          const shine=wa*vertex[a+4]+wb*vertex[b+4]+wc*vertex[c+4];
          const shade=wa*vertex[a+5]+wb*vertex[b+5]+wc*vertex[c+5];
          if(ink)diffuse*=1-shade*(.040+.31*tex.dots[it]/255);
          const k=index*4,t=it*4;
          img.data[k]=tex.pixels[t]*diffuse+shine;
          img.data[k+1]=tex.pixels[t+1]*diffuse+shine*.98;
          img.data[k+2]=tex.pixels[t+2]*diffuse+shine*.96;
          img.data[k+3]=255;depth[index]=zz;owner[index]=id;
          if(xx<extent[0])extent[0]=xx;if(xx>extent[2])extent[2]=xx;
          if(yy<extent[1])extent[1]=yy;if(yy>extent[3])extent[3]=yy;
        }
      }
    }
    const [x0,y0,x1,y1]=extent;
    if(ink&&x1>=x0) {
      const band=Math.max(1,Math.round(Math.min(w,h)/410));
      for(let y=Math.max(band,y0);y<=Math.min(h-band-1,y1);y++)for(let x=Math.max(band,x0);x<=Math.min(w-band-1,x1);x++){
        const k=y*w+x,id=owner[k];if(id<0)continue;
        if(owner[k-band]===id&&owner[k+band]===id&&owner[k-band*w]===id&&owner[k+band*w]===id)continue;
        const t=k*4;img.data[t]=41;img.data[t+1]=34;img.data[t+2]=39;
      }
    }
    // Replace the entire previous layer, including pixels the dice uncovered.
    // Explicit clearing also works on canvas backends that blend transparent uploads.
    ctx.clearRect(0,0,w,h);
    if(x1>=x0)ctx.putImageData(img,0,0);
    return {canvas,extent};
  }
  return {raster};
}
