import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.START_COUNT_ENGINE||'chromium';
const selected=engine==='webkit'?webkit:chromium;
const executablePath=engine==='webkit'?process.env.WEBKIT_PATH:process.env.CHROMIUM_PATH;
const browser=await selected.launch(executablePath?{executablePath}:undefined);
const context=await browser.newContext({viewport:{width:402,height:700},hasTouch:true,serviceWorkers:'block'});
const origin='https://chameleonjp-lab.github.io';
const root='/otoshidama_chinchiro/';
const home=origin+root;
const start=1797030000000,id='7e338239-ffaf-4c17-959f-31388e70ce77';
const app=new Set(['ranking.js','receipt-staging.js','receipt-batch.js']);
const sends=[];
let available=false;
try {
  await context.exposeFunction('collect',async(name,payload)=>{
    sends.push([name,payload]);
    return available;
  });
  await context.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(!u.href.startsWith(home) || route.request().method()!=='GET') return route.abort();
    const path=u.pathname.slice(root.length);
    if(!path)return route.fulfill({contentType:'text/html',body:`<!doctype html><script type="module">
      import {createRankingClient} from './ranking.js';
      window.counter=createRankingClient({storage:undefined,batch:null,newId:()=>'${id}',
        now:()=>window.fakeNow,report:()=>{},send:async(name,data)=>{
          if(await collect(name,data))return true;
          throw Object.assign(Error('paused'),{retryAfterMs:600000});
        }});
    </script>`});
    if(!app.has(path))return route.fulfill({status:404});
    const body=await readFile(new URL('../src/game/'+path,import.meta.url));
    return route.fulfill({contentType:'text/javascript',body});
  });
  async function open(time){
    const page=await context.newPage();
    await page.addInitScript(t=>{ window.fakeNow=t; },time);
    await page.goto(home);
    await page.waitForFunction(()=>Boolean(window.counter));
    return page;
  }
  const first=await open(start);
  await first.evaluate(async()=>{counter.start();await counter.retry();});
  await first.close();
  available=true;
  const next=await open(start+599999);
  await next.evaluate(()=>counter.retry());
  assert.equal(sends.length,1);
  await next.evaluate(()=>{window.fakeNow++;return counter.retry();});
  assert.deepEqual(sends,[['chinchiro_start_v1',{p_play_id:id}],['chinchiro_start_v1',{p_play_id:id}]]);
  await next.close();
  const again=await open(start+900000);
  await again.evaluate(()=>counter.retry());
  assert.equal(sends.length,2);
  console.log(engine+': legacy ID survived reopen, Retry-After, and acknowledgement without changing route');
} finally {await browser.close();}
