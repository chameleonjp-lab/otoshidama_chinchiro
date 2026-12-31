import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {chromium,webkit} = await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await (process.env.START_COUNT_ENGINE==='webkit'?webkit:chromium).launch();
const old='https://chameleonjp-lab.github.io/otoshidama_chinchiro/';
const site='https://chameleonjp.com/otoshidama_chinchiro/';
const move=await readFile('legacy-dist/index.html','utf8');
const id='c4f93495-e508-4431-94de-500243f87ef3';
const key='otoshidama.pending.v1.';
const result={p_play_id:id,p_name:'test',p_wins:1,p_losses:0,p_draws:0,p_streak:1,p_single:'100',p_winnings:'100',p_loss:'0'};
const context=await browser.newContext({viewport:{width:402,height:874},isMobile:true,serviceWorkers:'block'});
let accept=true;
const sent=[];
try {
  await context.route('**/*',async route=>{
    const req=route.request(), url=new URL(req.url());
    if(req.url().startsWith(old))return route.fulfill({contentType:'text/html',
      body:url.pathname.endsWith('inspect')?'<p>inspect</p>':move});
    if(req.url().startsWith(site))return route.fulfill({contentType:'text/html',body:'<p>new site</p>'});
    if(url.origin!=='https://mlpnjgezrnhdxsxolyzj.supabase.co')return route.abort();
    const headers={'Access-Control-Allow-Origin':new URL(old).origin,
      'Access-Control-Allow-Headers':'content-type, apikey','Access-Control-Allow-Methods':'POST, OPTIONS'};
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    const rpc=url.pathname.split('/').pop(), body=req.postDataJSON();
    sent.push([rpc,body]);
    await route.fulfill({headers,contentType:'application/json',
      body:JSON.stringify(rpc==='chinchiro_start_batch_v1'?{status:'accepted',accepted_through:1}:accept)});
  });
  const page=await context.newPage();
  async function inspect() { await page.goto(old+'inspect'); }
  async function visit(path='',expected='') {
    await page.goto(old+path,{waitUntil:'commit'});
    await page.waitForURL(site+expected,{timeout:12000});
    assert.equal(page.url(),site+expected);
    await inspect();
  }
  await visit('index.html?lang=zh-Hant&next=https://example.org/&legacy=1#private','?lang=zh-Hant');
  assert.deepEqual(sent,[]);
  await page.evaluate(({key,id,result})=>{
    localStorage.setItem('otoshidama.lang','pt-BR');
    localStorage.setItem(key+'start.'+id,JSON.stringify({p_play_id:id}));
    localStorage.setItem(key+'result.'+id,JSON.stringify(result));
  },{key,id,result});
  await visit('?lang=fr','?lang=fr');
  assert.deepEqual(sent,[['chinchiro_start_v1',{p_play_id:id}],['chinchiro_finish_v1',result]]);
  await visit('?lang=invalid','?lang=pt-BR');
  assert.equal(sent.length,2);
  accept=false;
  await page.evaluate(({key,id,result})=>localStorage.setItem(key+'result.'+id,JSON.stringify(result)),{key,id,result});
  await visit('','?lang=pt-BR');
  assert.equal(sent.length,3);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key+'result.'+id),JSON.stringify(result));
  accept=true;
  await visit('','?lang=pt-BR');
  assert.equal(sent.length,4);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key+'result.'+id),null);
  const staged='d7e6d8e0-2ae5-4fa1-b5f5-75f71db58a68';
  await page.evaluate(id=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('chinchiro-legacy-start-staging-v1',1);
    q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{
      const tx=q.result.transaction('starts','readwrite');
      tx.objectStore('starts').put({p_play_id:id,startedAt:Date.now()-120000});
      tx.oncomplete=()=>{q.result.close();resolve()};
      tx.onabort=()=>reject(tx.error);
    };
  }),staged);
  await visit('','?lang=pt-BR');
  assert.deepEqual(sent[4],['chinchiro_start_v1',{p_play_id:staged}]);
  const newer='afe004fd-989c-4522-90d2-709b7022ac7f';
  await page.evaluate(({id,result})=>{
    const k='otoshidama.pending.receipts.v2.';
    localStorage.setItem(k+'start.'+id,JSON.stringify({p_play_id:id,startedAt:Date.now()-120000}));
    localStorage.setItem(k+'result.'+id,JSON.stringify({...result,p_play_id:id}));
  },{id:newer,result});
  await visit('','?lang=pt-BR');
  assert.equal(sent[5][0],'chinchiro_start_batch_v1');
  assert.deepEqual(sent[5][1].p_play_ids,[newer]);
  assert.deepEqual(sent[6],['chinchiro_finish_v1',{...result,p_play_id:newer}]);
  await visit('','?lang=pt-BR');
  assert.equal(sent.length,7);
  console.log('Old links redirect, keep only the language, retry queued IDs and never create a play.');
} finally {
  await browser.close();
}
