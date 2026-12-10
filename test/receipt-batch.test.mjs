import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createRankingClient,legacyRetryDelay} from '../src/game/ranking.js';
import {createReceiptOutbox,createReceiptBatchClient,playDayJst} from '../src/game/receipt-batch.js';

const disk=new Map();
const store={get length(){return disk.size;}, key:i=>[...disk.keys()][i],
  getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};
const turn=()=>new Promise(resolve=>setImmediate(resolve));
const id=n=>'83f1e99b-1546-4a6f-8870-'+String(n).padStart(12,'0');
const record={wins:0, losses:0, draws:1, maxStreak:0, maxSingleWin:0n, winnings:0n, lossAmount:0n};
test('new actual start is durable and finish-time name waits for its receipt; old tab owns legacy keys only',async()=>{
 const main=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
 const starts=main.match(/function submitNamedResult\(\) \{[\s\S]*?^\}\nfunction startPlay\(\) \{[\s\S]*?^\}/m)?.[0];
 assert.ok(starts);
 assert.match(main,/prepare\(\);\s+startPlay\(\);/);
 assert.match(main,/round\+\+; prepare\(\);/);
 disk.clear();
 let time=Date.parse('2026-12-07T14:59:59Z'), n=100, canSend=false;
 const accepted=new Set(), staged=new Map(), calls=[], retired=[];
 const batch={
  append:async (x,t)=>staged.set(x,t),
  getStatus:async x=>({known:staged.has(x),accepted:accepted.has(x)}),
  ensureReceipt:async x=>{
   calls.push(['batch',x]);
   if(canSend)accepted.add(x);
   return accepted.has(x);
  },
  flush:async()=>false,
 };
 const send=async (route,payload)=>{calls.push([route,payload]);return true;};
 const first=createRankingClient({storage:store,newId:()=>id(++n),enableBatch:true,batch,send,now:()=>time,host:null,report:x=>retired.push(x)});
 const game=vm.createContext({ranking:first,record,playId:undefined,savedPlayerName:'',resultSubmitted:false});
 vm.runInContext(starts+'\nstartPlay();',game);
 const run=game.playId;
 assert.ok([...disk.keys()].some(k=>k.endsWith('start.'+run)&&k.includes('.receipts.v2.')));
 vm.runInContext('submitNamedResult();',game);await turn();
 assert.equal(calls.length,0);
 time+=2_000;
 assert.equal(playDayJst(staged.get(run)),'2026-12-07');
 assert.equal(playDayJst(time),'2026-12-08');
 vm.runInContext("savedPlayerName='うちゃ'; submitNamedResult(); submitNamedResult();",game);await turn();
 assert.deepEqual(calls,[['batch',run]]);
 assert.ok([...disk.keys()].some(k=>k.endsWith('result.'+run)));
 const oldKeys=[...disk.keys()].filter(k=>k.startsWith('otoshidama.pending.v1.'));
 assert.deepEqual(oldKeys,[]);
 // Reopen after switch off: reconstruct pending named result from its dedicated key.
 canSend=true; accepted.add(run);time+=60_000;
 const opened=createRankingClient({storage:store,enableBatch:false,batch,send,now:()=>time,host:null,newId:()=>id(++n)});
 await opened.retry();
 assert.equal(calls.at(-1)[0],'chinchiro_finish_v1');assert.equal(calls.at(-1)[1].p_name,'うちゃ');
 assert.equal(calls.at(-1)[1].p_play_id,run);
 const legacy=opened.start();await turn();
 assert.equal(calls.at(-1)[0],'chinchiro_start_v1');assert.equal(calls.at(-1)[1].p_play_id,legacy);
 assert.equal(calls.filter(([x])=>x==='chinchiro_finish_v1').length,1);
 assert.equal(retired.length,0);
});
test('legacy durable pending entries keep independent old transport even after new routing',async()=>{
 disk.clear();const legacy='otoshidama.pending.v1.';const run=id(500);
 disk.set(legacy+'start.'+run,JSON.stringify({p_play_id:run}));
 disk.set(legacy+'result.'+run,JSON.stringify({p_play_id:run,p_name:'fixture'}));
 const sent=[];
 const client=createRankingClient({enableBatch:true,batch:{append(){throw Error('must not import v1');}},storage:store,host:null,
   send:async (route,payload)=>{sent.push([route,payload]);return true;}});
 await client.retry();assert.deepEqual(sent.map(x=>x[0]),['chinchiro_start_v1','chinchiro_finish_v1']);
 assert.equal(sent[0][1].p_play_id,run);assert.equal(disk.size,0);
});
test('batch transport sends ordered UUIDs, preserves ambiguity and caps urgent attempts',async()=>{
 let now=Date.parse('2026-12-07T14:59:59Z'),ack=0,n=0;
 const rows=[1,2].map(seq=>({seq,id:id(seq),day:'2026-12-07'}));
 const sent=[], replies=[null,{status:'accepted',accepted_through:1},{status:'accepted',accepted_through:2}];
 const outbox={
  getStatus:async id=>({known:true,accepted:rows.find(x=>x.id===id).seq<=ack}),
  claim:async (_t,_f,owner)=>ack>=rows.length?null:{owner,producer:id(30),first:ack+1,rows:rows.slice(ack)},
  settle:async (_s,result)=>{if(result.status!=='accepted')return false;ack=result.accepted_through;return true;},
 };
 const c=createReceiptBatchClient({outbox,now:()=>now,uuid:()=>id(++n),transport:async payload=>{
   sent.push(payload);const response=replies.shift();if(!response)throw Error('ambiguous response');return response;
 }});
 assert.equal(await c.ensureReceipt(id(2)),false);
 assert.equal(ack,0);
 const first=sent[0];
 now+=1000;
 assert.equal(await c.ensureReceipt(id(2)),true);
 assert.deepEqual(sent[1],first);
 assert.deepEqual(sent[2].p_play_ids,[id(2)]);
 assert.equal(sent[2].p_from,2);
 assert.equal(ack,2);
});

test('a newer server cursor confirms only the starts in the sent payload', async () => {
  const meta = new Map([['s', {owner:'sender-a', last:2, ack:0, leaseUntil:20_000, failures:0}]]);
  const request = operation => {
    const result = {};
    queueMicrotask(() => {
      result.result = operation();
      result.onsuccess();
    });
    return result;
  };
  const indexedDB = {
    open: () => request(() => ({
      transaction() {
        const tx = {
          objectStore: () => ({
            get: key => request(() => structuredClone(meta.get(key))),
            getAll: (minimum, limit) => request(() => [{seq:2}].filter(row=>row.seq>=minimum).slice(0,limit)),
            put: (value, key) => request(() => {
              meta.set(key, structuredClone(value));
            }),
          }),
        };
        setImmediate(() => tx.oncomplete());
        return tx;
      },
    })),
  };
  const outbox = createReceiptOutbox({indexedDB,keyRange:{lowerBound:n=>n}});
  const sent = {owner:'sender-a', rows:[{seq:1}]};
  assert.equal(await outbox.settle(sent, {status:'accepted', accepted_through:2}, 60_000, () => 0.5), true);
  assert.equal(meta.get('s').ack, 1);
  assert.equal(meta.get('s').last, 2);
  assert.equal(meta.get('s').due, 120_000);

  // The same stored starts can be retried and acknowledged by a request that actually contains them.
  assert.equal(await outbox.claim(60_001,true,'second-tab-close'),null);
  assert.equal(await outbox.claim(119_999,true,'before-boundary'),null);
  const expedited=await outbox.claim(60_002,'named-result','named-result');
  assert.equal(expedited.first,2);
  meta.get('s').owner=null;meta.get('s').leaseUntil=0;
  const next=await outbox.claim(120_000,true,'sender-b');
  assert.equal(next.first,2);
  assert.equal(await outbox.settle(next,
    {status:'accepted', accepted_through:2}, 120_000, () => 0.5), true);
  assert.equal(meta.get('s').ack, 2);
});


test('a blocked main journal and a failed localStorage write keep the original record in independent staging',async()=>{
 const stageRows=new Map(), primary=new Map();
 const startedAt=Date.parse('2026-12-08T14:59:59Z');
 const storage={length:0,setItem(){throw new Error('quota');},getItem(){return null;}};
 const staging={
  async save(row){if(!stageRows.has(row.p_play_id))stageRows.set(row.p_play_id,row);return stageRows.get(row.p_play_id);},
  async remove(k){stageRows.delete(k);},
  async list(){return [...stageRows.values()];},
  async transferAll(batch){
   for(const item of await this.list()){
    await batch.append(item.p_play_id,item.startedAt);
    await this.remove(item.p_play_id);
   }
  }
 };
 let unblock;const hold=new Promise(ok=>unblock=ok);
 const calls=[]; let allowResult=false; let clock=startedAt;
 const a=createRankingClient({newId:()=>id(401),now:()=>startedAt,storage,staging,enableBatch:true,
  batch:{append:async()=>hold.then(()=>{throw Error('previous page stopped');})}});
 const playId=a.start(); await turn();
 assert.equal(stageRows.get(playId).startedAt,startedAt);
 assert.equal(primary.size,0);
 const current=createRankingClient({storage,staging,now:()=>clock,
  host:{addEventListener(){},setInterval(){},document:{addEventListener(){}}},
  enableBatch:false,send:async(route,payload)=>{calls.push([route,payload.p_play_id]);return true;},
  batch:{append:async(key,time)=>{if(!primary.has(key))primary.set(key,time);},
   getStatus:async key=>({known:primary.has(key),accepted:allowResult&&primary.has(key)}),
   ensureReceipt:async key=>allowResult&&primary.has(key),flush:async()=>false}
 });
 await turn(); assert.deepEqual([...primary],[[playId,startedAt]]);assert.equal(stageRows.size,0);
 assert.equal(await current.finish(playId,'fixture',record),false);assert.deepEqual(calls,[]);
 allowResult=true;clock+=60001;
 assert.equal(await current.finish(playId,'fixture',record),true);
 assert.deepEqual(calls,[['chinchiro_finish_v1',playId]]);
 unblock();await turn();
});

test('a named result submitted before page startup recovery finds the staged receipt rather than using the old sender',async()=>{
 const playId=id(435),startedAt=Date.parse('2026-12-08T14:59:59Z');
 let appended=null; const calls=[];
 const client=createRankingClient({host:null,enableBatch:false,storage:null,
  staging:{get:async k=>k===playId?{p_play_id:k,startedAt}:undefined},
  batch:{
   getStatus:async()=>({known:false,accepted:false}),
   append:async (k,t)=>{appended=[k,t];},
   ensureReceipt:async k=>k===appended?.[0]
  },
  send:async (route,payload)=>{calls.push([route,payload.p_play_id]);return true;}
 });
 assert.equal(await client.finish(playId,'fixture',record),true);
 assert.deepEqual(appended,[playId,startedAt]);
 assert.deepEqual(calls,[['chinchiro_finish_v1',playId]]);
});

test('corrupted staging and a failed append do not block a separate healthy start',async()=>{
 const {transferStagedStarts}=await import('../src/game/receipt-staging.js');
 const t=Date.parse('2026-12-08T14:59:59Z');
 const bad={p_play_id:id(601),startedAt:null};
 const retry={p_play_id:id(602),startedAt:t};
 const good={p_play_id:id(603),startedAt:t};
 const kept=[bad,retry,good], attempted=[], removed=[];
 const stage={list:async()=>kept,remove:async k=>removed.push(k)};
 await assert.rejects(transferStagedStarts(stage,{append:async (idAt,time)=>{
   attempted.push([idAt,time]);if(idAt===retry.p_play_id)throw Error('journal busy');
 }}),/Invalid start timestamp/);
 assert.deepEqual(attempted,[[retry.p_play_id,t],[good.p_play_id,t]]);
 assert.deepEqual(removed,[good.p_play_id]);
});

test('legacy transient start failure shares backoff across tabs without changing the receipt',async()=>{
 const originalId=id(701),key='otoshidama.pending.v1.start.'+originalId;
 const data=new Map([[key,JSON.stringify({p_play_id:originalId})]]);
 const storage={get length(){return data.size;},key:i=>[...data.keys()][i],
  getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 let held=false,tick=1,fail=true,release;
 const wait=new Promise(resolve=>release=resolve);
 const lockRequest={async request(name,options,run){
  assert.equal(name,'otoshidama.legacy-start.'+originalId);
  assert.equal(options.ifAvailable,true);
  if(held)return run(null);
  held=true;
  try{return await run({name});}
  finally{held=false;}
 }};
 const requests=[];
 const open=()=>createRankingClient({storage,enableBatch:false,batch:null,staging:null,host:null,
  legacyLocks:lockRequest,now:()=>tick,send:async(method,body)=>{
   requests.push([method,body]);if(!fail)return true;
   await wait;throw Object.assign(Error('503'),{retryAfterMs:61000});
  }});
 const first=open(), second=open(), sent=first.retry();
 await turn();await second.retry();
 assert.deepEqual(requests,[['chinchiro_start_v1',{p_play_id:originalId}]]);
 release();await sent;
 assert.equal(data.get(key),JSON.stringify({p_play_id:originalId}));
 const reopened=open();tick=61000;await reopened.retry();assert.equal(requests.length,1);
 tick=61001;fail=false;await reopened.retry();
 assert.deepEqual(requests,[['chinchiro_start_v1',{p_play_id:originalId}],['chinchiro_start_v1',{p_play_id:originalId}]]);
 assert.equal(data.size,0);
});

test('legacy replay honors either Retry-After seconds or an HTTP date',()=>{
 const now=Date.parse('2026-12-08T11:00:00Z');
 assert.equal(legacyRetryDelay(' 61 ',now),61000);
 assert.equal(legacyRetryDelay(new Date(now+61000).toUTCString(),now),61000);
 assert.equal(legacyRetryDelay(new Date(now-1000).toUTCString(),now),0);
 assert.equal(legacyRetryDelay('garbled',now),0);
 assert.equal(legacyRetryDelay('7200',now),3600000);
});

function recoveryFixture({terminal}={}) {
  const meta=new Map([['s',{producer:id(90),owner:'old-inflight',last:3,ack:0,due:0,failures:0,terminal}]]);
  const rows=[{seq:1,id:id(1),day:'2026-12-08'},{seq:2,id:id(2),day:'2026-12-07'},{seq:3,id:id(3),day:'2026-12-08'}];
  const result=action=>{const q={};queueMicrotask(()=>{q.result=action();q.onsuccess();});return q;};
  const indexedDB={open:()=>result(()=>({transaction(){
    const tx={objectStore:name=>name==='meta'?{
      get:k=>result(()=>structuredClone(meta.get(k))),put:(value,key)=>result(()=>meta.set(key,structuredClone(value))),
    }:{
      getAll:(lo,limit)=>result(()=>rows.filter(r=>r.seq>=lo).slice(0,limit)),
      index:()=>({get:uuid=>result(()=>rows.find(r=>r.id===uuid))}),
    }};
    setImmediate(()=>tx.oncomplete());return tx;
  }}))};
  return {meta,rows,outbox:createReceiptOutbox({indexedDB,keyRange:{lowerBound:n=>n},uuid:()=>id(91)})};
}
const datedRejection={status:'invalid',reason:'receipt_conflict_or_day_before_rollout',
  rejection_kind:'before_rollout',rejected_ordinal:2,accepted_through:0};
test('proved old receipt holds only after a separately acknowledged prefix; stale replies do not count',async()=>{
  const {meta,rows,outbox}=recoveryFixture();
  const initial=await outbox.claim(60_000,false,'one');
  await outbox.settle(initial,datedRejection,60_000,()=>0.5);
  assert.equal(await outbox.claim(119_999,true,'forced'),null);
  const prefix=await outbox.claim(120_000,false,'two');
  assert.deepEqual(prefix.rows,[rows[0]]);
  await outbox.settle(prefix,{status:'accepted',accepted_through:1},120_000,()=>0.5);
  const proof=await outbox.claim(180_000,false,'three');
  await outbox.settle(proof,{...datedRejection,accepted_through:1},180_000,()=>0.5);
  assert.equal(meta.get('s').ack,1);
  assert.equal(meta.get('s').terminal,'receipt_stream_recovery');
  const last=await outbox.claim(240_000,false,'four');
  assert.deepEqual([last.producer,last.first,last.rows],[id(91),1,[rows[2]]]);
  assert.equal(await outbox.settle(proof,{status:'accepted',accepted_through:3},240_000,()=>0.5),false);
  await outbox.settle(last,{status:'accepted',accepted_through:1},240_000,()=>0.5);
  assert.deepEqual(await Promise.all(rows.map(async r=>(await outbox.getStatus(r.id)).accepted)),[true,false,true]);
  assert.equal(rows[1].day,'2026-12-07');
});
test('an old stopped journal probes the original cursor once and does not clear an ambiguous response',async()=>{
  const {meta,outbox}=recoveryFixture({terminal:datedRejection.reason});
  assert.equal(await outbox.claim(60_000,true,'start'),null);
  const sent=await outbox.claim(120_000,false,'probe');
  assert.equal(sent.producer,id(90));
  assert.equal(sent.first,1);
  await outbox.settle(sent,{status:'invalid', reason:datedRejection.reason,accepted_through:0},120_000,()=>0.5);
  assert.equal(await outbox.claim(300_000,true,'again'),null);
  assert.equal(meta.get('s').ack,0);
  assert.equal(meta.get('r').terminal,datedRejection.reason);
});

test('DB cursor ahead after lost acknowledgement must be checked by replaying the prefix',async()=>{
  const {meta,rows,outbox}=recoveryFixture();
  const initial=await outbox.claim(60_000,false,'first');
  await outbox.settle(initial,{...datedRejection,accepted_through:1},60_000,()=>0.5);
  assert.equal(meta.get('s').ack,0);
  assert.equal((await outbox.getStatus(rows[0].id)).accepted,false);
  const prefix=await outbox.claim(120_000,false,'prefix');
  assert.deepEqual(prefix.rows,[rows[0]]);
  await outbox.settle(prefix,{status:'accepted',accepted_through:1},120_000,()=>0.5);
  assert.equal((await outbox.getStatus(rows[0].id)).accepted,true);
  const next=await outbox.claim(180_000,false,'next');
  await outbox.settle(next,{...datedRejection,accepted_through:1},180_000,()=>0.5);
  const tail=await outbox.claim(240_000,false,'tail');
  assert.deepEqual(tail.rows,[rows[2]]);
  assert.equal((await outbox.getStatus(rows[1].id)).accepted,false);
});
test('cursor at the rejected slot is contradictory and cannot retire any receipt',async()=>{
  const {meta,rows,outbox}=recoveryFixture();
  const initial=await outbox.claim(60_000,false,'first');
  await outbox.settle(initial,{...datedRejection,accepted_through:2},60_000,()=>0.5);
  assert.equal(meta.has('r'),false);
  assert.equal(meta.get('s').ack,0);
  assert.deepEqual(await Promise.all(rows.map(async row=>(await outbox.getStatus(row.id)).accepted)),[false,false,false]);
});

test('partial acceptance preserves the interval, identity, and ranking receipt boundary',async()=>{
  const {meta,rows,outbox}=recoveryFixture();
  for(let seq=4;seq<=35;seq++) rows.push({seq,id:id(seq),day:'2026-12-08'});
  meta.set('s',{...meta.get('s'),last:35});
  let time=60_000;
  let packet=await outbox.claim(time,false,'first');
  for(let through=1;through<=4;through++){
    assert.ok(packet,'positive partial acknowledgement must not extend the normal interval');
    assert.equal(packet.first,through);
    assert.equal(packet.rows[0].id,rows[through-1].id);
    const wait=through===1?90_000:60_000;
    assert.equal(await outbox.settle(packet,{status:'accepted',accepted_through:through,retry_after_seconds:wait/1000},time,()=>.5),true);
    assert.equal((await outbox.getStatus(rows[through-1].id)).accepted,true);
    assert.equal((await outbox.getStatus(rows[through].id)).accepted,false);
    assert.equal(await outbox.claim(time+wait-1,'named-result','too-early'),null);
    time+=wait;
    packet=await outbox.claim(time,false,'after-'+through);
  }
  for (const wait of [60_000,120_000]) {
    assert.ok(packet);
    assert.equal(await outbox.settle(packet,{status:'accepted',accepted_through:4},time,()=>.5),false);
    assert.equal(await outbox.claim(time+wait-1,'named-result','keep-waiting'),null);
    time+=wait;
    packet=await outbox.claim(time,false,'retry-'+wait);
    assert.equal(packet?.rows[0].id,rows[4].id);
    assert.equal((await outbox.getStatus(rows[4].id)).accepted,false);
  }
});

test('exactly identified foreign-game receipt is held and never unlocks its score',async()=>{
  const {meta,rows,outbox}=recoveryFixture();
  const conflict={...datedRejection,rejection_kind:'receipt_conflict'};
  const packet=await outbox.claim(60_000,false,'all');
  await outbox.settle(packet,conflict,60_000,()=>.5);
  const first=await outbox.claim(120_000,false,'prefix');
  assert.ok(first,'valid prefix before confirmed conflict must remain sendable');
  assert.deepEqual(first.rows,[rows[0]]);
  await outbox.settle(first,{status:'accepted',accepted_through:1},120_000,()=>.5);
  await outbox.settle(await outbox.claim(180_000,false,'conflict'),{...conflict,accepted_through:1},180_000,()=>.5);
  const suffix=await outbox.claim(240_000,false,'suffix');
  assert.deepEqual([suffix.producer,suffix.first,suffix.rows],[id(91),1,[rows[2]]]);
  await outbox.settle(suffix,{status:'accepted',accepted_through:1},240_000,()=>.5);
  assert.deepEqual(await Promise.all(rows.map(async r=>(await outbox.getStatus(r.id)).accepted)),[true,false,true]);
  assert.deepEqual(meta.get('r').held,{2:'receipt_conflict'});
  assert.equal(rows[1].day,'2026-12-07');
});

test('ambiguous, contradictory or unknown conflict proof cannot move the cursor',async()=>{
  for (const proof of [
    {...datedRejection,rejection_kind:'receipt_conflict',rejected_ordinal:undefined},
    {...datedRejection,rejection_kind:'receipt_conflict',accepted_through:2},
    {...datedRejection,rejection_kind:'receipt_conflict',rejected_ordinal:4},
    {...datedRejection,rejection_kind:'unrecognized'},
    {...datedRejection,reason:'receipt_conflict',rejection_kind:'receipt_conflict'},
  ]) {
    const {meta,rows,outbox}=recoveryFixture();
    await outbox.settle(await outbox.claim(60_000,false,'claim'),proof,60_000,()=>.5);
    assert.equal(meta.get('s').ack,0);
    assert.equal(meta.has('r'),false);
    assert.deepEqual(await Promise.all(rows.map(async r=>(await outbox.getStatus(r.id)).accepted)),[false,false,false]);
  }
});

test('transient legacy start replays at its deadline without a user event', async () => {
 const memory=new Map(),timers=new Map(),calls=[];
 const storage={get length(){return memory.size;},key:i=>[...memory.keys()][i],
  getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 let clock=0,ticket=0;
 const host={navigator:{onLine:true},document:{hidden:false},
  setTimeout(fn,delay){timers.set(++ticket,{fn,at:clock+delay});return ticket;},
  clearTimeout(key){timers.delete(key);}};
 const run=id(901);
 const client=createRankingClient({host,storage,batch:null,enableBatch:false,now:()=>clock,newId:()=>run,
  send:async (route,body)=>{
   calls.push([clock,route,body.p_play_id]);
   if(calls.length===1) throw Object.assign(Error('503'),{retryAfterMs:61_000});
   return true;
  }});
 async function tick(at) {
  clock=at;
  for(const [key,job] of [...timers]) if(job.at<=clock){timers.delete(key);await job.fn();}
  await turn();
 }
 assert.equal(client.start(),run);
 await turn();
 assert.equal(await client.finish(run,'保持',record),false);
 await tick(60_999);
 assert.deepEqual(calls,[[0,'chinchiro_start_v1',run]]);
 await tick(61_000);
 assert.deepEqual(calls,[[0,'chinchiro_start_v1',run],[61_000,'chinchiro_start_v1',run],[61_000,'chinchiro_finish_v1',run]]);
 assert.equal(timers.size,0);
 assert.equal(memory.size,0);
});

test('a second foreground tab skips a settled start while the first tab sends its result', async () => {
 const memory=new Map(),calls=[],contexts=[];
 const storage={get length(){return memory.size;},key:i=>[...memory.keys()][i],
  getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 let clock=1;
 const run=id(902);
 let finishRelease;
 const finishWait=new Promise(resolve=>{finishRelease=resolve;});
 const startHeld=new Set();
 const locks={async request(name,_options,fn){
  if(startHeld.has(name))return fn(null);
  startHeld.add(name);try{return await fn({});}finally{startHeld.delete(name);}
 }};
 const send=async(route,body)=>{
  calls.push([route,body.p_play_id]);
  if(calls.length===1) throw Object.assign(Error('503'),{retryAfterMs:61_000});
  if(route==='chinchiro_finish_v1')await finishWait;
  return true;
 };
 const tab=()=>{
  const timers=new Map();let seq=0;
  const host={navigator:{onLine:true},document:{hidden:false},
   setTimeout(fn,delay){timers.set(++seq,{fn,at:clock+delay});return seq;},clearTimeout(key){timers.delete(key);}};
  const client=createRankingClient({host,storage,batch:null,enableBatch:false,legacyLocks:locks,
   now:()=>clock,newId:()=>run,send});
  contexts.push({timers,client});return client;
 };
 function fire(index){
  const timers=contexts[index].timers;
  const jobs=[...timers].filter(([,job])=>job.at<=clock);
  for(const [key] of jobs)timers.delete(key);
  return Promise.all(jobs.map(([,job])=>job.fn()));
 }
 const a=tab();a.start();await turn();
 assert.equal(await a.finish(run,'保持',record),false);
 const b=tab();await b.retry();
 clock=61_001;
 const first=fire(0);await turn();
 const second=fire(1);await turn();
 try {
  assert.deepEqual(calls.map(([route])=>route),['chinchiro_start_v1','chinchiro_start_v1','chinchiro_finish_v1']);
 } finally {finishRelease();await Promise.all([first,second]);}
 assert.equal(memory.size,0);
});

test('a legacy HTTP 200 false holds a named result and retries after the intake window', async t => {
 const memory=new Map(),timers=new Map(),calls=[];
 const storage={get length(){return memory.size;},key:i=>[...memory.keys()][i],
  getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 let clock=10,ticket=0;
 const host={navigator:{onLine:true},document:{hidden:false},
  setTimeout(fn,delay){timers.set(++ticket,{fn,at:clock+delay});return ticket;},
  clearTimeout(key){timers.delete(key);}};
 const run=id(903);
 t.mock.property(globalThis,'fetch',async (url,{body})=>{
  calls.push([clock,url.split('/').at(-1),JSON.parse(body).p_play_id]);
  return new Response(calls.length===1?'false':'true',{status:200});
 });
 const previous=Object.getOwnPropertyDescriptor(globalThis,'location');
 Object.defineProperty(globalThis,'location',{configurable:true,value:{origin:'https://chameleonjp-lab.github.io'}});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'location',previous);else delete globalThis.location;});
 const client=createRankingClient({host,storage,batch:null,enableBatch:false,now:()=>clock,newId:()=>run});
 async function tick(at) {
  clock=at;
  for(const [key,job] of [...timers]) if(job.at<=clock){timers.delete(key);await job.fn();}
  await turn();
 }
 assert.equal(client.start(),run);
 await turn();
 assert.equal(await client.finish(run,'保留',record),false);
 await tick(60_009);
 assert.deepEqual(calls,[[10,'chinchiro_start_v1',run]]);
 await tick(60_010);
 assert.deepEqual(calls,[[10,'chinchiro_start_v1',run],[60_010,'chinchiro_start_v1',run],[60_010,'chinchiro_finish_v1',run]]);
 assert.equal(timers.size,0);
 assert.equal(memory.size,0);
});

test('automatic retries pace multiple starts due at the same time within one tab', async () => {
 const timers=new Map(),calls=[];
 let clock=0,ticket=0,counter=910;
 const host={navigator:{onLine:true},document:{hidden:false},
  setTimeout(fn,delay){timers.set(++ticket,{fn,at:clock+delay});return ticket;},
  clearTimeout(key){timers.delete(key);}};
 const tries=new Map();
 const client=createRankingClient({host,storage:null,batch:null,enableBatch:false,now:()=>clock,newId:()=>id(++counter),
  send:async(_route,{p_play_id})=>{
   calls.push([clock,p_play_id]);
   if(!tries.has(p_play_id)) {
    tries.set(p_play_id,true);
    throw Object.assign(Error('503'),{retryAfterMs:60_000});
   }
   return true;
  }});
 for(let i=0;i<3;i++) client.start();
 await turn();
 assert.equal(timers.size,1);
 async function tick(at) {
  clock=at;
  for(const [key,job] of [...timers]) if(job.at<=clock){timers.delete(key);await job.fn();}
 }
 for(const n of [59_999,60_000,64_999,65_000,69_999,70_000])await tick(n);
 assert.deepEqual(calls.slice(3),[[60_000,id(911)],[65_000,id(912)],[70_000,id(913)]]);
 assert.equal(timers.size,0);
});
