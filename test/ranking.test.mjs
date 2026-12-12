import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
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

function rankingTransport(fetch,{at=Date.parse('2026-12-06T14:59:59Z'),schedule=setTimeout,cancel=clearTimeout}={}){
  const source=readFileSync(new URL('../src/game/ranking.js',import.meta.url),'utf8');
  const from=source.indexOf('export function legacyRetryDelay'),to=source.indexOf('function createBrowserBatch',from);
  assert.ok(from>=0&&to>from);
  const transport=source.slice(from,to).replace('export function legacyRetryDelay','function legacyRetryDelay');
  return runInNewContext(transport+'\nrequest',{
    URL,gameUrl,location:new URL(gameUrl),fetch,
    endpoint:'https://example.invalid/',publishableKey:'fixture',
    Date:class extends Date{static now(){return at;}},
    AbortSignal:{},AbortController,setTimeout:schedule,clearTimeout:cancel,
  });
}
test('batch transport retains 429 seconds and 503 HTTP-date delays',async()=>{
  const at=Date.parse('2026-12-06T14:59:59Z');
  for(const [status,value,wanted] of [[429,'600',600],[503,new Date(at+600_000).toUTCString(),600],[503,null,0]]){
    const request=rankingTransport(async()=>({ok:false,status,headers:{get:()=>value}}),{at});
    const out=await request('fixture',{},true);
    assert.equal(out.status,'retry');
    assert.equal(out.retry_after_seconds,wanted);
  }
});
test('a stalled ranking response body times out where AbortSignal.timeout is absent',async()=>{
  let expire,cleared=0,aborted=false,entered;
  const bodyRead=new Promise(resolve=>{entered=resolve;});
  const request=rankingTransport(async(_url,options)=>{
    assert.ok(options.signal);
    options.signal.addEventListener('abort',()=>{aborted=true;});
    return {ok:true,json:()=>{entered();return new Promise(()=>{});}};
  },{schedule(fn,delay){assert.equal(delay,8000);expire=fn;return 1;},cancel(){cleared++;}});
  const inFlight=request('fixture',{},true);
  await bodyRead;expire();
  await assert.rejects(inFlight,/Ranking response deadline/);
  assert.equal(aborted,true);
  assert.equal(cleared,1);
});

test('cold IndexedDB denial does not stop legacy play and schedules one recovery probe', async () => {
  const names=['location','indexedDB','fetch'];
  const previous=names.map(name=>Object.getOwnPropertyDescriptor(globalThis,name));
  let reads=0, supports=false, opened=[], delays=[], polling=[], calls=[], handlers=[];
  const store={get length(){return this.rows.size},rows:new Map(),getItem(k){return this.rows.get(k)??null;},
    setItem(k,v){this.rows.set(k,v);},removeItem(k){this.rows.delete(k);},key(i){return [...this.rows.keys()][i];}};
  const fakeHost={
    setTimeout(fn,delay){delays.push({fn,delay});return delays.length;},clearTimeout(){},
    setInterval(fn,delay){polling.push({fn,delay});return polling.length;},
    addEventListener(name){handlers.push(name);},document:{addEventListener(name){handlers.push(name);}},
  };
  const browserFactory={open(name){opened.push(name);return {};}}; // Do not complete DB requests or call any server.
  const id='11111111-1111-4111-8111-111111111111';
  try {
    Object.defineProperty(globalThis,'location',{configurable:true,value:{origin:new URL(gameUrl).origin}});
    Object.defineProperty(globalThis,'indexedDB',{configurable:true,get(){
      reads++;
      if(!supports)throw new DOMException('temporary storage denial','SecurityError');
      return browserFactory;
    }});
    Object.defineProperty(globalThis,'fetch',{configurable:true,value:async()=>{throw Error('network is forbidden');}});
    const client=createRankingClient({storage:store,host:fakeHost,newId:()=>id,legacyStaging:null,
      send:async(...args)=>{calls.push(args);return true;},report(){}});
    assert.equal(client.start(),id);
    await client.retry();
    assert.deepEqual(calls,[['chinchiro_start_v1',{p_play_id:id}]]);
    assert.equal(reads,1);
    assert.deepEqual(delays.map(t=>t.delay),[30000]);
    assert.deepEqual(polling,[]);
    store.setItem('otoshidama.pending.receipts.used.v2','1');
    const counts={wins:1,losses:0,draws:0,maxStreak:1,maxSingleWin:1n,winnings:1n,lossAmount:0n};
    assert.equal(await client.finish('22222222-2222-4222-8222-222222222222','test',counts),false,
      'do not misclassify an old result while its receipt journal is inaccessible');
    assert.equal(await client.finish(id,'test',counts),true,'known legacy remains independent');
    delays[0].fn(); // Still denied at the first timer callback.
    assert.equal(reads,2);
    assert.deepEqual(delays.map(t=>t.delay),[30000,30000]);
    assert.deepEqual(polling,[]);
    supports=true;delays[1].fn();
    assert.deepEqual(polling.map(t=>t.delay),[5000]);
    assert.deepEqual(handlers,['pagehide','online','visibilitychange']);
    assert.equal(opened[0],'chinchiro-receipt-staging-v1');
    await client.retry();
    assert.deepEqual(calls.map(([op,payload])=>[op,payload.p_play_id]),[['chinchiro_start_v1',id],['chinchiro_finish_v1',id]]);
  } finally {
    for(const [i,name] of names.entries()) {
      if(previous[i])Object.defineProperty(globalThis,name,previous[i]);
      else delete globalThis[name];
    }
  }
});

test('a legacy start survives a closed tab without LocalStorage and respects its retry deadline', async () => {
  const id='7e338239-ffaf-4c17-959f-31388e70ce77', start=1797030000000;
  let now=start;
  const rows=new Map(), sends=[];
  const legacyStaging={
    save:async row=>{if(!rows.has(row.p_play_id)) rows.set(row.p_play_id,{...row});return rows.get(row.p_play_id);},
    list:async()=>[...rows.values()],get:async id=>rows.get(id),
    defer:async(id,at)=>{const row=rows.get(id);if (row) rows.set(id,{...row,retryAt:Math.max(row.retryAt??0,at)});},
    ack:async(id,at)=>{const row=rows.get(id);if (row && (row.retryAt??0)===at) rows.delete(id);},
  };
  const fail=createRankingClient({storage:undefined,legacyStaging,now:()=>now,newId:()=>id,send:async(name,args)=>{
    sends.push([name,args]);throw Object.assign(Error('offline'),{retryAfterMs:600_000});
  }});
  assert.equal(fail.start(),id);
  await fail.retry();
  assert.equal(rows.get(id)?.startedAt,start);
  assert.equal(rows.get(id)?.retryAt,start+600_000);
  const reopened=createRankingClient({storage:undefined,legacyStaging,now:()=>now,send:async(name,args)=>{sends.push([name,args]);return true;}});
  now=start+599_999;
  await reopened.retry();
  assert.equal(sends.length,1);
  now++;
  await reopened.retry();
  assert.deepEqual(sends,[['chinchiro_start_v1',{p_play_id:id}],['chinchiro_start_v1',{p_play_id:id}]]);
  assert.equal(rows.has(id),false);
});

test('a known legacy backup with denied reads cannot bypass another tab retry deadline', async () => {
  const id='7e338239-ffaf-4c17-959f-31388e70ce77', start=1797030000000;
  let now=start+10000, deny=true, sent=0;
  // The initial discovery can read an old view, while the guarded read may see
  // a newer deadline written by another tab, or be denied until recovery.
  const firstView={p_play_id:id,startedAt:start,retryAt:start+5000};
  const latest={...firstView,retryAt:start+70000};
  const legacyStaging={list:async()=>[firstView],get:async()=>{if(deny)throw Error('read denied');return latest;},ack:async()=>{}};
  const client=createRankingClient({legacyStaging,now:()=>now,report:()=>{},send:async()=>{sent++;return true;}});
  await client.retry();
  assert.equal(sent,0);
  deny=false;now=start+69999;
  await client.retry();
  assert.equal(sent,0);
  now++;
  await client.retry();
  assert.equal(sent,1);
});
