import * as THREE from '../../vendor/three.module.min.js';
import { createResinDice } from './dice-resin-view.js';
import { bowlSurfaces } from './bowl-art.js';
import { EDGE } from './dice-physics.js';

function texture(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const result = new THREE.CanvasTexture(canvas);
  result.colorSpace = THREE.SRGBColorSpace;
  return result;
}
function porcelain(scene) {
  for(const {vertices,indices,tex} of bowlSurfaces()){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices.flatMap(v=>v.slice(0,3)),3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(vertices.flatMap(v=>v.slice(3)),2));
    geo.setIndex(indices);geo.computeVertexNormals();
    const map=new THREE.CanvasTexture(tex);map.colorSpace=THREE.SRGBColorSpace;
    const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));
    scene.add(mesh);
  }
  const contact = texture(128, (ctx,size) => {
    const g=ctx.createRadialGradient(size/2,size/2,10,size/2,size/2,size/2);
    g.addColorStop(0,'rgba(36,27,32,0.58)');g.addColorStop(.70,'rgba(36,27,32,0.40)');
    g.addColorStop(1,'rgba(36,27,32,0)');ctx.fillStyle=g;ctx.fillRect(0,0,size,size);
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(7.6,5.5),
    new THREE.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(0.47,-1.94,-0.12);scene.add(shadow);
}

export function createWebGLDiceView(canvas,gl,camera,simulation) {
  const renderer = new THREE.WebGLRenderer({ canvas, context:gl,alpha:true,antialias:true,powerPreference:'low-power' });
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfffaf2,0xa29394,2.05));
  const sun = new THREE.DirectionalLight(0xfff5e7,1.75);
  sun.position.set(-3.5,8,3);
  sun.castShadow=true;sun.shadow.mapSize.set(512,512);
  Object.assign(sun.shadow.camera,{left:-4.8,right:4.8,top:5,bottom:-5,near:0.4,far:18});
  sun.shadow.normalBias=0.018;sun.shadow.bias=-0.00025;scene.add(sun);
  porcelain(scene);
  const meshes=createResinDice(renderer,scene,simulation.dice.length);
  const shadowTex=texture(64,(ctx,size)=>{
    const gradient=ctx.createRadialGradient(32,32,4,32,32,32);
    gradient.addColorStop(0,'rgba(4,3,7,.78)');gradient.addColorStop(1,'rgba(4,3,7,0)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,size,size);
  });
  const shadowGeometry=new THREE.PlaneGeometry(EDGE*1.53,EDGE*1.53);
  const diceShadows=meshes.map(()=>{
    const sprite=new THREE.Mesh(shadowGeometry,new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));
    sprite.rotation.x=-Math.PI/2;scene.add(sprite);return sprite;
  });
  function draw() {
    simulation.dice.forEach((body,i)=>{
      const shadow=diceShadows[i];
      shadow.position.set(body.position.x+.06,.038,body.position.z+.055);
      shadow.scale.setScalar(1+Math.min(.45,Math.max(0,body.position.y-EDGE/2))*.3);
      shadow.material.opacity=Math.max(.2,.88-body.position.y*.14);
      meshes[i].position.copy(body.position);
      meshes[i].quaternion.copy(body.quaternion);
    });
    renderer.render(scene,camera);
  }
  function resize(w,h,dpr) {
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
  }
  return {draw,resize};
}

