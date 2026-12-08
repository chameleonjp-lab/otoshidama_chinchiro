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
  save:row=>tx('readwrite',async s=>{const old=await req(s.get(row.p_play_id));if(!old)await req(s.add(row));return old??row;}),
  get:id=>tx('readonly',s=>req(s.get(id))),
  remove:id=>tx('readwrite',s=>req(s.delete(id))),
  list:()=>tx('readonly',s=>req(s.getAll())),
  async transferAll(outbox) {
   for(const {p_play_id,startedAt} of await this.list()){
    await outbox.append(p_play_id,startedAt);
    await tx('readwrite',s=>req(s.delete(p_play_id)));
   }
  }
 }
}
