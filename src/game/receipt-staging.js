import { playDayJst } from './receipt-batch.js';

const uuidV4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
function validateStart(row){
 if(typeof row?.p_play_id!=='string'||!uuidV4.test(row.p_play_id))throw new TypeError('Invalid staged receipt ID');
 playDayJst(row.startedAt);
}
export async function transferStagedStarts(staging,outbox){
 let firstError;
 for(const row of await staging.list()){
  try {
   validateStart(row);
   await outbox.append(row.p_play_id,row.startedAt);
   await staging.remove(row.p_play_id);
  } catch(error) { firstError??=error; }
 }
 if(firstError)throw firstError;
}

const req=q=>new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
export function createStaging(indexedDB,name='chinchiro-receipt-staging-v1'){
 let opening;
 const open=()=>opening??=(async()=>{
  const q=indexedDB.open(name,1);
  q.onupgradeneeded=()=>q.result.createObjectStore('starts',{keyPath:'p_play_id'});
  const db=await req(q);db.onversionchange=()=>{db.close();opening=undefined};
  return db;
 })().catch(e=>{opening=undefined;throw e});
 async function tx(mode,op){
  const t=(await open()).transaction('starts',mode);
  const done=new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=()=>no(t.error??Error('staging transaction aborted'))});
  const [v]=await Promise.all([op(t.objectStore('starts')),done]);return v;
 }
 return {
  save:async row=>{ validateStart(row); return tx('readwrite',async s=>{const old=await req(s.get(row.p_play_id));if(old)validateStart(old);else await req(s.add(row));return old??row;}); },
  get:id=>tx('readonly',s=>req(s.get(id))),
  remove:id=>tx('readwrite',s=>req(s.delete(id))),
  list:()=>tx('readonly',s=>req(s.getAll())),
  defer:(id,retryAt)=>tx('readwrite',async s=>{
   const row=await req(s.get(id));
   if(row && (row.retryAt??0)<retryAt)await req(s.put({...row,retryAt}));
  }),
  ack:(id,expectedRetryAt)=>tx('readwrite',async s=>{
   const row=await req(s.get(id));
   if(row && (row.retryAt??0)===expectedRetryAt)await req(s.delete(id));
  }),
  transferAll(outbox){return transferStagedStarts(this,outbox); }
 }
}
