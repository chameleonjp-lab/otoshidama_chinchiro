import * as THREE from '../../vendor/three.module.min.js';
import { createWebGLDiceView } from './webgl-view.js';
import { createDiceReplay } from './replay.js';
import { createThrowCamera } from './dice-camera.js';
import { createGlow } from './dice-glow.js';
import { createCanvasDiceView } from './dice-canvas.js';
import { createSimulation } from './dice-physics.js';

export function createDiceScene(container, {onImpact} = {}) {
  const replay = createDiceReplay(onImpact);
  const simulation = createSimulation(Math.random, replay.onContact);
  const camera=new THREE.OrthographicCamera(-4,4,3.3,-3.3,0.1,40);
  const framing=createThrowCamera(camera);
  const display=simulation.dice.map(body=>({
    position:new THREE.Vector3().copy(body.position), quaternion:new THREE.Quaternion().copy(body.quaternion),
    velocity:new THREE.Vector3()
  }));
  let canvas = document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!gl) canvas=document.createElement('canvas');
  const view=gl ? createWebGLDiceView(canvas,gl,camera,{dice:display}) :
    createCanvasDiceView(canvas,camera,display);
  canvas.dataset.renderer=gl ? 'webgl2' : 'canvas-projection';
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label','どんぶりと3個のサイコロ');
  Object.assign(canvas.style,{display:'block',position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'});
  if(getComputedStyle(container).position === 'static') container.style.position='relative';
  container.prepend(canvas);
  const draw=view.draw;
  const glow=createGlow(container,camera,display);
  function resize() {
    const width=container.clientWidth,height=container.clientHeight;
    if(!width || !height) return;
    const ratio=width/height;
    const halfHeight=Math.max(4.55,4.55/ratio);
    camera.left=-halfHeight*ratio;camera.right=-camera.left;
    camera.top=halfHeight;camera.bottom=-halfHeight;
    camera.updateProjectionMatrix();
    const ratioPixels=Math.min(window.devicePixelRatio || 1,2);
    view.resize(width,height,ratioPixels);glow.resize(width,height,ratioPixels);draw();
  }
  const preview = container.querySelector('.table-ready');
  // Once the still is decoded it can survive mobile compositor buffer clears.
  function showPreview() {
    if (preview?.isConnected && preview.naturalWidth) canvas.style.visibility = 'hidden';
  }
  preview?.addEventListener('load', showPreview, {once:true});
  showPreview();
  function drawRoll() {
    canvas.style.visibility = 'visible';
    draw();
    if (preview?.isConnected) preview.remove();
  }
  const roll = replay.player({ simulation, display, framing, canvas, glow, draw:drawRoll });
  canvas.addEventListener('webglcontextrestored', () => requestAnimationFrame(draw));
  const observer = new ResizeObserver(resize);
  observer.observe(container);resize();
  return { roll, resize, highlight:glow.highlight, setTimeScale:replay.setTimeScale };
}
