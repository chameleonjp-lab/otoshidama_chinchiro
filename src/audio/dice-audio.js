// Each contact excites a short, noisy attack and the decaying modes of the
// material. Corner-to-corner rolling uses a much shorter resin contact.
const surfaces = {
  base: {length:.14, noise:.72, decay:.0027, modes:[[385,.032,.28],[960,.023,.24],[1835,.015,.19],[3320,.009,.10]]},
  wall: {length:.21, noise:.62, decay:.0025, modes:[[660,.048,.29],[1490,.033,.27],[2680,.022,.20],[4250,.012,.09]]},
  dice: {length:.064, noise:.96, decay:.0022, modes:[[1220,.014,.23],[2480,.009,.20],[3940,.007,.15]]},
  roll: {length:.054, noise:.70, decay:.0034, modes:[[470,.012,.25],[1070,.008,.17],[2180,.006,.13]]}
};

function makeContactBuffer(context, surface, variation) {
  const rate=context.sampleRate;
  const buffer=context.createBuffer(1,Math.ceil(surface.length*rate),rate);
  const pcm=buffer.getChannelData(0);
  const stretch=.975+variation*.021;
  let seed=773+variation*1009, previous=0, smooth=0;
  for(let i=0;i<pcm.length;i++) {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const white=seed/2147483648-1, t=i/rate;
    smooth+=.37*(white-smooth);
    const contact=.45*(white-previous)+.55*smooth;
    previous=white;
    let value=surface.noise*contact*Math.exp(-t/surface.decay);
    for(const [frequency,decay,gain] of surface.modes) {
      value+=gain*Math.exp(-t/decay)*Math.sin(2*Math.PI*frequency*stretch*t);
    }
    pcm[i]=value*Math.min(1,t/.00032)*Math.min(1,(pcm.length-i)/(.004*rate));
  }
  return buffer;
}

export function createDiceAudio(context, master, playing) {
  const bank=new Map();
  let variant=0, origin=null;
  function beginThrow(){origin=null;}
  function strike(strength,kind,pan=0,time) {
    const material=kind==='bowl'?'base':kind, surface=surfaces[material];
    if(!surface || strength<=0 || playing.size>=48)return;
    const now=context.currentTime;
    let at=now+.003;
    if(Number.isFinite(time)) {
      if(origin===null || Math.abs(origin+time-now)>.085)origin=now+.012-time;
      at=Math.max(at,Math.min(now+.065,origin+time));
    }
    const v=variant++%3, key=material+v;
    let buffer=bank.get(key);
    if(!buffer){buffer=makeContactBuffer(context,surface,v);bank.set(key,buffer);}
    const source=context.createBufferSource(), gain=context.createGain();
    source.buffer=buffer;source.playbackRate.value=.96+Math.random()*.08;
    const force=Math.min(1,strength);
    gain.gain.value=(material==='roll'?.20:.53)*Math.pow(force,.74);
    source.connect(gain);
    const panner=context.createStereoPanner?.();
    if(panner){panner.pan.value=Math.max(-.7,Math.min(.7,pan*.7));gain.connect(panner);panner.connect(master);}
    else gain.connect(master);
    playing.add(source);
    source.onended=()=>{playing.delete(source);source.disconnect();gain.disconnect();panner?.disconnect();};
    source.start(at);
  }
  return {beginThrow,strike};
}
