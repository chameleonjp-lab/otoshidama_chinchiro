/* Pachinko-inspired ORIGINAL effects. No samples, third-party recordings, or melodies. */
(function (global) {
  'use strict';
  const PRESETS = [
    { id:'kyuiin', name:'キュイーン', category:'告知', duration:1.30, desc:'上昇する電子音と鋭いきらめき' },
    { id:'pokyuun', name:'ポキューン', category:'告知', duration:1.15, desc:'軽い破裂音から伸びる電子音' },
    { id:'pikiiin', name:'ピキーン', category:'告知', duration:1.65, desc:'鋭い金属音と長めの余韻' },
    { id:'double', name:'ダブル告知', category:'告知', duration:1.75, desc:'短い告知を２回重ねる' },
    { id:'rainbow', name:'プレミア告知', category:'告知', duration:2.6, desc:'高音の連続と広がる和音' },
    { id:'horyu', name:'保留変化', category:'予告', duration:0.85, desc:'軽い変化音と３段階の上昇音' },
    { id:'sakiyomi', name:'先読み', category:'予告', duration:1.60, desc:'規則的な警告音と高い余韻' },
    { id:'sakibare', name:'先バレ風', category:'予告', duration:1.65, desc:'低音の衝撃と鋭い警告音' },
    { id:'chance', name:'チャンス', category:'予告', duration:1.25, desc:'短い上昇音を３回' },
    { id:'pipi', name:'高速警告', category:'予告', duration:1.3, desc:'高音の繰り返しで期待感を出す' },
    { id:'reach', name:'リーチ成立', category:'リーチ', duration:1.85, desc:'上昇音から緊張感のある着地音' },
    { id:'super', name:'スーパーリーチ', category:'リーチ', duration:3.0, desc:'うなり・上昇音・衝撃音' },
    { id:'gekiatsu', name:'激アツ', category:'リーチ', duration:2.65, desc:'重い衝撃音と迫る高音' },
    { id:'cutin', name:'カットイン', category:'リーチ', duration:0.95, desc:'風を切る音と短い衝撃音' },
    { id:'yakumono', name:'役物作動', category:'リーチ', duration:2.05, desc:'回転する機械音と固定音' },
    { id:'nyusho', name:'入賞', category:'進行', duration:0.4, desc:'短く歯切れのよい電子音' },
    { id:'button', name:'ボタン連打', category:'進行', duration:1.35, desc:'連続する入力受付音' },
    { id:'hatsurei', name:'大当たり', category:'結果', duration:2.85, desc:'衝撃・光の上昇・祝福の音' },
    { id:'seven', name:'図柄揃い', category:'結果', duration:1.85, desc:'３つの高音から華やかな和音' },
    { id:'revival', name:'復活演出', category:'結果', duration:3.2, desc:'静けさ・上昇・強い復帰音' },
    { id:'continue', name:'継続告知', category:'結果', duration:2.25, desc:'緊張音から上向きに展開' },
    { id:'miss', name:'ハズレ', category:'結果', duration:1.3, desc:'下がる音と短い消失音' }
  ];
  const getPreset = (id) => PRESETS.find(p=>p.id===id);
  const clamp=(v,lo,hi)=>Math.max(lo, Math.min(hi,v));
  function normalize(opts={}) {
    return {
      pitch:clamp(Number(opts.pitch)||0,-12,12),
      speed:clamp(Number(opts.speed)||100,60,160)/100,
      bright:clamp(Number(opts.bright ?? 65),0,100),
      echo:clamp(Number(opts.echo ?? 28),0,100),
      power:clamp(Number(opts.power ?? 75),0,100),
      volume:clamp(Number(opts.volume ?? 62),0,100)
    };
  }
  function schedule(ctx, id, settings={}, at=ctx.currentTime+0.018) {
    const p=getPreset(id);
    if (!p) throw new Error('不明な効果音: '+id);
    const o=normalize(settings), sp=o.speed, pitch=Math.pow(2,o.pitch/12), power=0.7+o.power/100*0.6;
    const t=(v)=>at+v/sp;
    const bus=ctx.createGain(); bus.gain.value=1;
    const high=ctx.createBiquadFilter(); high.type='highpass';high.frequency.value=100;
    const low=ctx.createBiquadFilter(); low.type='lowpass';low.frequency.value=1800+o.bright*90;
    const comp=ctx.createDynamicsCompressor();comp.threshold.value=-17;comp.knee.value=10;comp.ratio.value=5;comp.attack.value=.003;comp.release.value=.23;
    const output=ctx.createGain();output.gain.value=(o.volume/100)*0.58;
    bus.connect(high);high.connect(low);low.connect(comp);comp.connect(output);output.connect(ctx.destination);
    const delay=ctx.createDelay(1);delay.delayTime.value=0.135/sp;
    const echoGain=ctx.createGain();echoGain.gain.value=o.echo/100*.21;
    const feedback=ctx.createGain();feedback.gain.value=.17;
    low.connect(delay);delay.connect(echoGain);echoGain.connect(output);
    delay.connect(feedback);feedback.connect(delay);
    function tone(start,dur,f0,f1,amp=.18,type='sine',other={}){
      const ts=t(start),d=Math.max(.015,dur/sp),end=ts+d;
      const osc=ctx.createOscillator();osc.type=type;
      const a=clamp(other.attack??.012,.003,d*.45), r=clamp(other.release??.14,.015,d*.75),pk=clamp(amp*power, .0001,.9);
      const g=ctx.createGain();g.gain.setValueAtTime(.0001,ts);
      g.gain.exponentialRampToValueAtTime(pk, ts+a);
      if(d>a+r) g.gain.setValueAtTime(pk, end-r);
      g.gain.exponentialRampToValueAtTime(.0001,end);
      const fStart=Math.max(25,f0*pitch),fEnd=Math.max(25,(f1||f0)*pitch);
      osc.frequency.setValueAtTime(fStart,ts);
      if (other.mid && Array.isArray(other.mid)) {
        let prev=0;
        for (const [fraction,f] of other.mid){
          if(fraction>prev&&fraction<1){osc.frequency.exponentialRampToValueAtTime(Math.max(25,f*pitch),ts+d*fraction);prev=fraction;}
        }
      }
      osc.frequency.exponentialRampToValueAtTime(fEnd,end);
      if(other.detune)osc.detune.value=other.detune;
      if(other.vibrato){
        const lfo=ctx.createOscillator(), depth=ctx.createGain();lfo.type='sine';lfo.frequency.value=other.vibrato.rate||15;
        depth.gain.value=other.vibrato.depth||25;
        lfo.connect(depth);depth.connect(osc.frequency);lfo.start(ts);lfo.stop(end);
      }
      osc.connect(g);g.connect(bus);osc.start(ts);osc.stop(end+.005);
    }
    let seed=123456789;
    const rnd=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
    function noise(start,dur,amp=.12,center=2000,quality=.8){
      const ts=t(start),d=Math.max(.015,dur/sp),n=Math.ceil(ctx.sampleRate*d);
      const b=ctx.createBuffer(1,n,ctx.sampleRate),data=b.getChannelData(0);
      for(let i=0;i<n;i++)data[i]=rnd()*2-1;
      const src=ctx.createBufferSource();src.buffer=b;
      const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=Math.min(center*pitch,ctx.sampleRate*.45);filter.Q.value=quality;
      const g=ctx.createGain();g.gain.setValueAtTime(.0001,ts);g.gain.linearRampToValueAtTime(amp*power,ts+Math.min(.016,d*.3));g.gain.exponentialRampToValueAtTime(.0001,ts+d);
      src.connect(filter);filter.connect(g);g.connect(bus);src.start(ts);src.stop(ts+d+.005);
    }
    function boom(start,amt=.28){tone(start,.23,120,51,amt,'sine',{attack:.004,release:.16});noise(start,.12,amt*.38,350,.9);}
    function sparkle(start,count=6,step=.055,base=950){
      for(let i=0;i<count;i++)tone(start+i*step,.17,base*Math.pow(1.14,i),base*1.48*Math.pow(1.14,i),.075,'sine',{attack:.004,release:.10});
    }
    function stinger(start=0){
      for(let i=0;i<3;i++)tone(start+i*.083,.22,630*Math.pow(1.19,i),1300*Math.pow(1.17,i),.13,'square',{attack:.004,release:.16});
    }
    function chord(start, freqs, dur=1, amp=.13){for (let i=0;i<freqs.length;i++)tone(start,dur,freqs[i],freqs[i]*1.003,amp/Math.sqrt(freqs.length),'triangle',{attack:.018,release:dur*.45});}
    switch(id){
      case 'kyuiin':
        tone(0,.97,530,2180,.23,'sawtooth',{attack:.012,release:.21,vibrato:{rate:24,depth:24},mid:[[.36,780],[.69,1500]]});
        tone(.06,.85,1060,3650,.13,'sine',{attack:.018,release:.3,vibrato:{rate:18,depth:33}});
        sparkle(.59,6,.065,1420);noise(.02,.13,.08,3800,1.1);break;
      case 'pokyuun':
        noise(0,.085,.29,850,1.5);tone(.01,.14,220,85,.3,'sine',{attack:.004,release:.08});
        tone(.045,.84,410,1780,.24,'square',{attack:.008,release:.24,mid:[[.21,720],[.45,1050],[.72,1670]]});
        tone(.17,.75,620,2320,.13,'sine',{attack:.016,release:.3,vibrato:{rate:13,depth:22}});sparkle(.62,3,.064,1500);break;
      case 'pikiiin':
        tone(0,1.4,1560,1500,.22,'sine',{attack:.004,release:1.18,vibrato:{rate:11,depth:9}});
        tone(0,.75,3120,2870,.11,'sine',{attack:.004,release:.66});
        tone(.015,.39,4780,4600,.06,'triangle',{attack:.003,release:.32});noise(0,.085,.18,6300,1.1);break;
      case 'double':
        for(let k=0;k<2;k++){const x=k*.69;tone(x,.55,620,2320,.19,'sawtooth',{attack:.006,release:.16});tone(x+.1,.45,1030,3260,.115,'sine',{attack:.014,release:.22});sparkle(x+.31,4,.047,1260);}break;
      case 'rainbow':
        stinger(0);sparkle(.28,13,.10,720);chord(1.34,[587,740,880,1174],1.16,.35);
        tone(.9,1.45,560,2100,.14,'sine',{attack:.22,release:.5,vibrato:{rate:9,depth:13}});break;
      case 'horyu':
        tone(0,.11,520,720,.17,'triangle',{attack:.004,release:.07});
        for(let i=0;i<3;i++)tone(.11+i*.15,.26,[900,1140,1500][i],[1030,1450,1960][i],.13,'sine',{attack:.009,release:.14});sparkle(.48,4,.06,1470);break;
      case 'sakiyomi':
        for(let i=0;i<4;i++){tone(i*.28,.15,660+i*25,1040+i*25,.15,'square',{attack:.004,release:.06});tone(i*.28,.17,120,87,.12,'sine',{attack:.005,release:.09});}tone(1.18,.33,1100,2250,.11,'sine');break;
      case 'sakibare':
        boom(0,.35);noise(.02,.17,.22,2900,.6);tone(.07,1.12,700,1370,.26,'sawtooth',{attack:.009,release:.33,vibrato:{rate:17,depth:45}});
        for(let i=0;i<3;i++)tone(.17+i*.27,.19,1460,1850,.16,'square',{attack:.003,release:.12});boom(.91,.23);break;
      case 'chance':
        for(let i=0;i<3;i++){tone(i*.31,.24,[520,680,850][i],[830,1040,1420][i],.21,'triangle',{attack:.005,release:.16});tone(i*.31,.19,[1000,1220,1600][i],[1420,1650,2060][i],.055,'sine',{attack:.006,release:.13});}sparkle(.85,3,.07,1800);break;
      case 'pipi':
        for(let i=0;i<8;i++)tone(i*.14,.09,1740+(i%2)*250,1970+(i%2)*200,.15,'square',{attack:.003,release:.04});tone(1.12,.12,1100,600,.12,'sine');break;
      case 'reach':
        tone(0,1.14,240,1280,.19,'sawtooth',{attack:.07,release:.26});tone(.18,.98,520,2130,.13,'sine',{attack:.1,release:.37});
        noise(.85,.3,.15,2800,.7);boom(1.03,.33);chord(1.08,[330,440,660],.65,.22);break;
      case 'super':
        boom(0,.24);tone(.15,1.8,90,1200,.19,'sawtooth',{attack:.2,release:.35,vibrato:{rate:9,depth:16}});
        tone(.42,1.65,540,2600,.11,'triangle',{attack:.18,release:.3});
        for(let i=0;i<4;i++)noise(.68+i*.27,.16,.11+i*.02,2500+i*600,1);
        boom(2.13,.42);stinger(2.17);chord(2.33,[440,554,659],.52,.22);break;
      case 'gekiatsu':
        boom(0,.42);noise(0,.35,.26,950,.6);
        for(let i=0;i<4;i++){boom(.45+i*.37,.21+i*.045);tone(.42+i*.37,.34,400+i*170,980+i*350,.18,'sawtooth',{attack:.009,release:.18});}
        tone(1.75,.55,740,2900,.22,'square',{attack:.04,release:.25});sparkle(2.05,6,.073,1300);break;
      case 'cutin':
        noise(0,.45,.36,3000,.55);tone(.04,.40,440,1420,.13,'sawtooth',{attack:.014,release:.18});
        boom(.39,.38);tone(.40,.48,650,1000,.20,'square',{attack:.003,release:.25});break;
      case 'yakumono':
        for(let i=0;i<15;i++) {tone(i*.085,.15,110+i*12,130+i*12,.08,'sawtooth',{attack:.004,release:.07});noise(i*.085,.06,.037,2200,1.5);}
        tone(.1,1.32,180,520,.11,'sawtooth',{attack:.08,release:.4});noise(1.48,.10,.25,1500,1);boom(1.51,.27);chord(1.55,[500,750],.4,.15);break;
      case 'nyusho':
        tone(0,.22,1250,1760,.20,'sine',{attack:.004,release:.15});tone(.013,.20,2400,2450,.065,'triangle',{attack:.004,release:.14});break;
      case 'button':
        for(let i=0;i<10;i++){tone(i*.116,.067,620+i*40,780+i*35,.15,'square',{attack:.002,release:.035});noise(i*.116,.037,.11,2800,1.2);}tone(1.17,.14,820,1220,.17,'triangle');break;
      case 'hatsurei':
        boom(0,.4);noise(0,.23,.22,3300,.7);stinger(.21);sparkle(.46,11,.088,1040);
        chord(1.19,[440,554,659,880,1108],1.5,.45);tone(.95,1.7,740,1930,.15,'sine',{attack:.09,release:.55});break;
      case 'seven':
        for(let i=0;i<3;i++){boom(i*.4,.17);tone(i*.4,.35,[590,740,880][i],[900,1100,1280][i],.20,'triangle',{attack:.008,release:.24});}
        chord(1.2,[440,554,660,880],.5,.38);sparkle(1.18,6,.074,1200);break;
      case 'revival':
        tone(0,.64,200,70,.11,'sine',{attack:.15,release:.3});noise(.56,.6,.075,750,.3);
        tone(.85,1.16,280,2700,.21,'sawtooth',{attack:.14,release:.25});tone(1.16,.9,710,3300,.11,'sine',{attack:.08,release:.23});
        boom(1.84,.48);stinger(1.98);chord(2.34,[440,660,880],.78,.34);break;
      case 'continue':
        tone(0,.45,340,210,.16,'triangle',{attack:.08,release:.24});
        for(let i=0;i<5;i++)tone(.44+i*.23,.26,460+i*210,680+i*260,.15,'square',{attack:.009,release:.14});
        boom(1.56,.25);sparkle(1.54,7,.078,1100);chord(1.67,[440,660,880],.48,.23);break;
      case 'miss':
        tone(0,.9,620,145,.20,'triangle',{attack:.014,release:.31,mid:[[.35,440],[.7,275]]});
        tone(.21,.62,410,125,.09,'sine',{attack:.01,release:.2});noise(.72,.13,.08,450,.3);break;
      default: throw new Error('Unknown id');
    }
    const end=t(p.duration)+.65;
    return {bus,end};
  }
  let audioCtx=null, active=null;
  async function play(id, settings={}){
    if(!getPreset(id))throw new Error('不明な効果音');
    const Context=global.AudioContext||global.webkitAudioContext;
    if(!Context)throw new Error('このブラウザはWeb Audio APIに対応していません');
    if(!audioCtx||audioCtx.state==='closed')audioCtx=new Context();
    if(audioCtx.state!=='running')await audioCtx.resume();
    if(active){active.bus.gain.cancelScheduledValues(audioCtx.currentTime);active.bus.gain.setTargetAtTime(0,audioCtx.currentTime,.02);}
    active=schedule(audioCtx,id,settings,audioCtx.currentTime+.025);
    return active;
  }
  function stop(){if(audioCtx&&active){active.bus.gain.cancelScheduledValues(audioCtx.currentTime);active.bus.gain.setTargetAtTime(0,audioCtx.currentTime,.015);active=null;}}
  function bufferToWav(buffer){
    const channels=Math.min(2,buffer.numberOfChannels),samples=buffer.length,sr=buffer.sampleRate;
    const bytes=new ArrayBuffer(44+samples*channels*2),v=new DataView(bytes);let off=0;
    function s(str){for(let i=0;i<str.length;i++)v.setUint8(off++,str.charCodeAt(i));}
    function u16(n){v.setUint16(off,n,true);off+=2;}function u32(n){v.setUint32(off,n,true);off+=4;}
    s('RIFF');u32(bytes.byteLength-8);s('WAVE');s('fmt ');u32(16);u16(1);u16(channels);u32(sr);u32(sr*channels*2);u16(channels*2);u16(16);s('data');u32(samples*channels*2);
    for(let i=0;i<samples;i++)for(let c=0;c<channels;c++){let x=buffer.getChannelData(c)[i];x=Math.max(-1,Math.min(1,x));v.setInt16(off,x<0?Math.round(x*32768):Math.round(x*32767),true);off+=2;}
    return new Blob([bytes],{type:'audio/wav'});
  }
  async function exportWav(id,settings={}){
    const p=getPreset(id);if(!p)throw new Error('不明な効果音');
    const o=normalize(settings),sr=44100;
    const len=Math.ceil(sr*(p.duration/o.speed+1.05));
    const ctx=new OfflineAudioContext(2,len,sr);
    schedule(ctx,id,settings,.018);
    const output=await ctx.startRendering();
    return bufferToWav(output);
  }
  global.PachinkoFX={presets:PRESETS,play,stop,exportWav,schedule,normalize};
})(typeof window!=='undefined'?window:globalThis);
