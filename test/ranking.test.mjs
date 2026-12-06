import test from 'node:test';
import assert from 'node:assert/strict';
import {createRankingClient, gameUrl, shareUrl} from '../src/game/ranking.js';

test('a failed start and confirmed result recover after a reload in the right order', async () => {
  const data = new Map();
  const storage = { get length(){return data.size;}, key:i=>Array.from(data.keys())[i],
    getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k) };
  const offline = createRankingClient({storage, newId:()=> 'test-run', send:async()=>false});
  const id = offline.start();
  assert.equal(await offline.finish(id,'うちゃ',{
    wins:2, losses:1, draws:1, maxStreak:2, maxSingleWin:500n, winnings:600n, lossAmount:1000n
  }),false);
  assert.equal(data.size,2);
  const calls = [];
  const online = createRankingClient({storage, send:async(name,args)=>{calls.push([name,args]);return true;}});
  await Promise.all([online.retry(),online.retry()]);
  assert.deepEqual(calls.map(c=>c[0]),['chinchiro_start_v1','chinchiro_finish_v1']);
  assert.equal(calls[1][1].p_loss,'-1000');
  assert.equal(calls[1][1].p_play_id,id);
  assert.equal(data.size,0);
});
test('X compose includes four lines with one canonical game URL', () => {
  const link = new URL(shareUrl('お年玉見習い','最終精算 −1,000円'));
  assert.deepEqual(link.searchParams.get('text').split('\n'),['お年玉見習い','最終精算 −1,000円','#お年玉チンチロ',gameUrl]);
});

test('home shares the title; result fallback saves the current PNG and opens X once', async () => {
  const { bindShareButtons } = await import('../src/ui/share.js');
  const { setLang } = await import('../src/i18n/index.js');
  setLang('ja');
  const nodes = new Map(), callbacks = [], saved = [], opened = [];
  class Element extends EventTarget {
    append(...children) { for (const child of children) if (child?.id) nodes.set(child.id, child); }
    setAttribute() {}
    removeAttribute(key) { delete this[key]; }
    querySelector() { return this; }
    querySelectorAll() { return []; }
    click() { saved.push(this.href); }
  }
  const g = new Proxy({ measureText: s => ({width: s.length * 20}) },
    { get: (obj,key) => obj[key] ?? (()=>{}) });
  const doc = {
    createElement: tag => tag === 'canvas' ? {getContext:()=>g,toBlob:cb=>callbacks.push(cb)} : new Element(),
    createTextNode: s => s,
    defaultView: {getComputedStyle:()=>({getPropertyValue:()=>'',backgroundImage:'none'})},
  };
  const ending = Object.assign(new Element(), {ownerDocument:doc,dataset:{theme:'win'}});
  const bar = () => ({style:{width:'0%'}});
  const ui = {
    homeShare:new Element(),resultShare:new Element(),ending,
    endHeading:{textContent:'最初の称号'},netMoney:{textContent:'±0円'},
    winBarWin:bar(),winBarDraw:bar(),winBarLoss:bar(),
  };
  const share = bindShareButtons(ui,(url,target,features)=>opened.push([new URL(url),target,features]));
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis,'navigator');
  let nativeCalls = 0;
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
    canShare: payload => payload.files[0] instanceof File && !('url' in payload),
    share: async () => { nativeCalls++; },
  }});
  try {
    ui.homeShare.dispatchEvent(new Event('click'));
    assert.equal(opened[0][0].hostname,'twitter.com');
    assert.deepEqual(opened[0][0].searchParams.get('text').split('\n'),['お年玉チンチロ','#お年玉チンチロ',gameUrl]);
    share.prepare();
    ui.endHeading.textContent='二連続オールインの生還者';
    ui.netMoney.textContent='＋33,000円';
    share.prepare();
    callbacks[0](new Blob(['stale'],{type:'image/png'}));
    assert.equal(nodes.get('resultImageSave').href,undefined);
    callbacks[1](new Blob(['current'],{type:'image/png'}));
    ui.resultShare.dispatchEvent(new Event('click'));
    assert.equal(saved.length,1);
    const [compose,target,features] = opened[1];
    assert.equal(compose.origin + compose.pathname,'https://x.com/intent/tweet');
    assert.deepEqual([target,features],['_blank','noopener,noreferrer']);
    assert.deepEqual(compose.searchParams.get('text').split('\n'),[
      'お年玉チンチロ','二連続オールインの生還者','最終精算 ＋33,000円','#お年玉チンチロ',gameUrl
    ]);
    assert.equal(await (await fetch(saved[0])).text(),'current');
    assert.equal(opened.length,2);
    assert.equal(nativeCalls,0);
    share.clear();
    await assert.rejects(fetch(saved[0]));
    share.prepare(); callbacks[2](null);
    ui.resultShare.dispatchEvent(new Event('click'));
    assert.equal(saved.length,1);
    assert.equal(opened.length,3);
    assert.equal(opened[2][0].href,compose.href);
  } finally {
    share.clear();
    if (previousNavigator) Object.defineProperty(globalThis,'navigator',previousNavigator);
    else delete globalThis.navigator;
  }
});
