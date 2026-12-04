import * as THREE from '../../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';
import { pigmentAtlas, threeResinGeometry } from './dice-resin.js';
import { EDGE } from './dice-physics.js';

function roomReflections(renderer){
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=192;
  const ctx=canvas.getContext('2d');
  const sky=ctx.createLinearGradient(0,0,0,canvas.height);
  sky.addColorStop(0,'#babaaf');sky.addColorStop(.49,'#97948e');sky.addColorStop(.50,'#383337');sky.addColorStop(1,'#171517');
  ctx.fillStyle=sky;ctx.fillRect(0,0,384,192);
  ctx.fillStyle='#fff9eb';ctx.fillRect(212,24,68,34);
  ctx.fillStyle='#dce9ee';ctx.fillRect(46,47,16,56);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.mapping=THREE.EquirectangularReflectionMapping;
  const generator=new THREE.PMREMGenerator(renderer);
  const result=generator.fromEquirectangular(map);
  map.dispose();generator.dispose();return result.texture;
}

export function createResinDice(renderer,scene,count){
  const atlas=new THREE.CanvasTexture(pigmentAtlas().canvas);atlas.colorSpace=THREE.SRGBColorSpace;
  const geometry=threeResinGeometry();
  const material=new THREE.MeshPhysicalMaterial({
    map:atlas,color:0xffffff,roughness:.245,metalness:0,ior:1.49,
    clearcoat:.72,clearcoatRoughness:.16,envMap:roomReflections(renderer),envMapIntensity:.52
  });
  // Keep the resin lighting intact and print the dots only on its shadow side.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vDieNormal;\n'+shader.vertexShader.replace(
      '#include <beginnormal_vertex>','#include <beginnormal_vertex>\n vDieNormal=mat3(modelMatrix)*normal;');
    shader.fragmentShader='varying vec3 vDieNormal;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        vec2 inkUv=fract(vMapUv*vec2(3.0,2.0))*17.0;
        vec2 spot=fract(inkUv+vec2(mod(floor(inkUv.y),2.0)*0.5,0.0))-0.5;
        float shade=1.0-smoothstep(0.12,0.74,dot(normalize(vDieNormal),normalize(vec3(-.47,.77,.43))));
        float aa=clamp(fwidth(inkUv.x)*.5,.035,.19);
        float pattern=1.0-smoothstep(.19-aa,.23+aa,length(spot));
        float unpainted=smoothstep(.25,.62,diffuseColor.g);
        outgoingLight*=1.0-shade*unpainted*(.047+.32*pattern);
        #include <opaque_fragment>
      `);
  };
  const silhouette=new RoundedBoxGeometry(EDGE,EDGE,EDGE,3,EDGE*.105);
  const edgeMaterial=new THREE.MeshBasicMaterial({color:0x19151a,side:THREE.BackSide});
  return Array.from({length:count},()=>{
    const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;
    // The ink follows the rounded outer blank; it never draws across a pip.
    const outline=new THREE.Mesh(silhouette,edgeMaterial);outline.scale.setScalar(1+.022/EDGE);mesh.add(outline);
    scene.add(mesh);return mesh;
  });
}
