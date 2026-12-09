// Receipt-preserving sender specific to Otoshidama Chinchiro.
const uuidV4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const max = 2147483647;
const minute = 60_000;
const request = q => new Promise((yes,no)=>{q.onsuccess=()=>yes(q.result);q.onerror=()=>no(q.error);});
export function playDayJst(t) {
  if (!Number.isFinite(t) || t<0 || t>253402214399999) throw new TypeError('Invalid start timestamp');
  return new Date(t + 9*60*minute).toISOString().slice(0,10);
}
export function createReceiptOutbox({indexedDB, keyRange, uuid, dbName='otoshidama-start-receipts:v2'}) {
  let opening;
  const open = async () => {
    if (!opening) {
      opening = (async () => {
        const q = indexedDB.open(dbName,1);
        q.onupgradeneeded=()=>{
          const db=q.result;
          db.createObjectStore('meta');
          db.createObjectStore('entries',{keyPath:'seq'}).createIndex('id','id',{unique:true});
        };
        return request(q);
      })();
    }
    try { return await opening; } catch (e) { opening=undefined; throw e; }
  };
  async function tx(work) {
    const transaction=(await open()).transaction(['meta','entries'],'readwrite');
    const done=new Promise((yes,no)=>{
      transaction.oncomplete=yes;
      transaction.onabort=()=>no(transaction.error??new Error('Start transaction aborted'));
    });
    const action=work(transaction.objectStore('meta'),transaction.objectStore('entries'))
      .catch(e=>{try {transaction.abort();} catch {} throw e;});
    return (await Promise.all([action,done]))[0];
  }
  return {
    append(id, startedAt) {
      if (typeof id!=='string' || !uuidV4.test(id)) throw new TypeError('Invalid receipt UUID');
      const day=playDayJst(startedAt);
      return tx(async(m,e)=>{
        const old=await request(e.index('id').get(id)); if(old) return old;
        const meta=await request(m.get('s'))??{producer:uuid(),last:0,ack:0,due:0,failures:0};
        if(!uuidV4.test(meta.producer)||meta.last>=max) throw new Error('Invalid or exhausted receipt stream');
        if(meta.last===meta.ack) meta.due=startedAt+minute;
        const row={seq:++meta.last,id,day};
        await request(e.add(row));await request(m.put(meta,'s'));return row;
      });
    },
    getStatus(id) {
      return tx(async (m,e)=>{
        const row=await request(e.index('id').get(id)); if(!row) return {known:false,accepted:false};
        const meta=await request(m.get('s'));const recovery=await request(m.get('r')); return {known:true,accepted:row.seq<=(recovery?.ack??meta.ack)&&!recovery?.held?.[row.seq]};
      });
    },
    claim(now,force,owner) {
      return tx(async(m,e)=>{
        const journal=await request(m.get('s'));
        if(!journal) return null;
        let recovery=await request(m.get('r'));
        // Probe a generic old rejection once using the same producer and cursor.
        // Keep the old marker so another tab cannot start a competing replay.
        if(!recovery && journal.terminal==='receipt_conflict_or_day_before_rollout' && journal.last>journal.ack) {
          recovery={producer:journal.producer,offset:0,ack:journal.ack,failures:1,due:now+minute};
          await request(m.put(recovery,'r'));
        }
        const meta=recovery??journal;
        if(journal.last<=meta.ack || meta.terminal || meta.leaseUntil>now ||
            (meta.due>now && (!force || meta.failures>0))) return null;
        // A named finish still verifies its start; a closing tab never skips this interval.
        if(force!=='named-result' && Number.isSafeInteger(meta.lastAcceptedAt) && now<meta.lastAcceptedAt+minute) return null;
        const first=meta.ack+1;
        const span=meta.stopBefore ? Math.min(30,meta.stopBefore-first) : 30;
        if(span<1) return null;
        const rows=await request(e.getAll(keyRange.lowerBound(first),span));
        if(rows.length===0 || rows[0].seq!==first ||
            rows.some((row,i)=>row.seq!==first+i)) throw new Error('Start journal has a sequence gap');
        meta.owner=owner;meta.leaseUntil=now+20_000;
        await request(m.put(meta,recovery?'r':'s'));return {owner,producer:meta.producer,first:first-(meta.offset??0),rows};
      });
    },
    settle(sent, data, now, random) {
      return tx(async(m)=>{
        const journal=await request(m.get('s'));
        const recovery=await request(m.get('r'));
        const s=recovery??journal, key=recovery?'r':'s';
        if(!s||s.owner!==sent.owner||s.producer!==sent.producer) return false;
        s.owner=null;s.leaseUntil=0;
        const offset=s.offset??0;
        const cursor=data?.accepted_through;
        const serverAck=Number.isSafeInteger(cursor)&&cursor>=0&&cursor<=max ? cursor+offset : NaN;
        const localReject=data?.rejected_ordinal+offset;
        const isExact=data?.status==='invalid'&&data.reason==='receipt_conflict_or_day_before_rollout'&&
          ['before_rollout','receipt_conflict'].includes(data.rejection_kind)&&Number.isSafeInteger(data.rejected_ordinal)&&
          serverAck>=s.ack&&serverAck<localReject&&localReject>=sent.rows[0].seq&&localReject<=sent.rows.at(-1).seq;
        if(isExact && localReject>s.ack+1) {
          // First replay only the prefix; never infer credit from a rejection, including a newer cursor.
          s.stopBefore=localReject; s.failures=1; s.due=now+minute;
          await request(m.put(s,key)); return false;
        }
        if(isExact) {
          const producer=uuid();
          if(!uuidV4.test(producer)||producer===s.producer) throw new Error('Invalid replacement receipt stream');
          const row=sent.rows[0];
          // Keep the original dated row and globally unique receipt in entries.
          // Older tabs still append to the journal, but cannot send or mark held rows accepted.
          journal.terminal='receipt_stream_recovery';
          journal.owner=null; journal.leaseUntil=0;
          await request(m.put(journal,'s'));
          await request(m.put({producer,offset:row.seq,ack:row.seq,failures:1,due:now+minute,
            held:{...s.held,[row.seq]:data.rejection_kind}},'r'));
          return false;
        }
        if(data?.status==='accepted' && Number.isSafeInteger(serverAck) && serverAck>=s.ack && serverAck<=max) {
          // The server can return its current cursor on a duplicate request.
          // Confirm only IDs/dates present in this particular payload.
          const ack=Math.min(serverAck,sent.rows.at(-1).seq);
          const progressed=ack>s.ack; const complete=ack>=journal.last;
          const partial=ack<sent.rows.at(-1).seq;
          if(progressed) s.lastAcceptedAt=now;
          s.ack=ack;
          if(s.stopBefore===ack+1) delete s.stopBefore;
          s.failures=partial?(progressed?1:s.failures+1):0;
          s.due=complete?0:partial?retryAt(now,s.failures,data,random):now+minute;
          await request(m.put(s,key));return progressed;
        }
        if(data?.status==='invalid'&&['invalid_input','slot_conflict','receipt_conflict',
          'receipt_conflict_or_day_before_rollout'].includes(data.reason)) {
          s.terminal=data.reason;await request(m.put(s,key));return false;
        }
        s.failures++;s.due=retryAt(now,s.failures,data,random);
        await request(m.put(s,key));return false;
      });
    },
  };
}
function retryAt(now, attempt, data, random) {
  const jitter=0.75+Math.max(0,Math.min(1,random()))*0.5;
  const given=Number(data?.retry_after_seconds);
  return now+Math.max(jitter*Math.min(15*minute,15_000*2**Math.min(6,attempt)),
    Number.isFinite(given)?Math.min(3600,Math.max(0,given))*1000:0,
    data?.status==='disabled'?5*minute:0);
}
export function createReceiptBatchClient({outbox,transport,uuid,now=Date.now,online=()=>true,random=Math.random,onError=()=>{}}) {
  let active;
  async function flush(force=false) {
    if(active||!online()) return active;
    active=(async()=>{
      const sent=await outbox.claim(now(),force,uuid()); if(!sent) return false;
      let reply;
      try {
        reply=await transport({
          p_producer_id:sent.producer,p_from:sent.first,
          p_play_ids:sent.rows.map(x=>x.id),p_play_days:sent.rows.map(x=>x.day)
        });
      } catch { reply={status:'retry'}; }
      return outbox.settle(sent,reply,now(),random);
    })().catch(error=>{onError(error);return false;}).finally(()=>{active=undefined;});
    return active;
  }
  return {
    append:outbox.append,getStatus:outbox.getStatus,flush,
    async ensureReceipt(id) {
      for(let i=0;i<2;i++){
        const status=await outbox.getStatus(id);
        if(status.accepted || !status.known) return status.accepted;
        if(!await flush('named-result')) break;
      }
      return (await outbox.getStatus(id)).accepted;
    }
  };
}

