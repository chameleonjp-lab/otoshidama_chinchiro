import { createStaging } from './receipt-staging.js';
import { createReceiptOutbox, createReceiptBatchClient } from './receipt-batch.js';

export const gameSlug = 'otoshidama_chinchiro';
export const gameUrl = 'https://chameleonjp-lab.github.io/' + gameSlug + '/';
const endpoint = 'https://mlpnjgezrnhdxsxolyzj.supabase.co/rest/v1/rpc/';
const publishableKey = 'sb_publishable_drzcy0v97knU6FgjqSgBHw_0A9XPdFM';

export function shareUrl(title, settlement) {
  const text = [title, settlement, '#お年玉チンチロ', gameUrl].filter(Boolean).join('\n');
  return 'https://twitter.com/intent/tweet?' + new URLSearchParams({text});
}

const batchNewStartsEnabled = false; // Enable only after the verified server, then test on-device.
const v2Marker = 'otoshidama.pending.receipts.used.v2';
const rankingError = error => globalThis.dispatchEvent?.(new CustomEvent('otoshidama-ranking-storage', {detail:{code:'receipt_journal_unavailable'}}));
export function legacyRetryDelay(header, now=Date.now()) {
  if(typeof header!=='string')return 0;
  const value=header.trim();
  const ms=/^\d+$/.test(value)?Number(value)*1000:Date.parse(value)-now;
  return Number.isNaN(ms)?0:Math.max(0,Math.min(3_600_000,ms));
}

async function request(name, args, readBatch=false) {
  if (!(globalThis.location?.origin === "https://chameleonjp-lab.github.io" || globalThis.location?.origin === "https://chameleonjp.com")) return false;
  const controller = typeof globalThis.AbortController === 'function' ? new globalThis.AbortController() : null;
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Ranking response deadline'));
      controller?.abort();
    }, 8000);
  });
  try {
    return await Promise.race([deadline, (async () => {
      const response = await fetch(endpoint + name, {
        method: 'POST', credentials: 'omit', redirect: 'error', keepalive: true,
        headers: { apikey: publishableKey, 'content-type': 'application/json' },
        signal: controller?.signal, body: JSON.stringify(args)
      });
      if (!readBatch) {
        if(name==='chinchiro_start_v1' && (response.status===408 || response.status===429 || response.status>=500)) {
          const retryAfterMs=legacyRetryDelay(response.headers.get('retry-after'));
          throw Object.assign(new Error('Legacy start is temporarily unavailable'),{retryAfterMs});
        }
        if(!response.ok) return false;
        const accepted=await response.json();
        // The legacy RPC returns the same boolean for intake pressure and other
        // refusals. Keep a valid pending record; do not assume a terminal rejection.
        if(name==='chinchiro_start_v1' && accepted===false)
          throw Object.assign(new Error('Legacy start not yet accepted'),{retryAfterMs:60_000});
        return accepted===true;
      }
      if (!response.ok) {
        const retry = response.status===429 || response.status===503 ? legacyRetryDelay(response.headers.get('retry-after')) : 0;
        return {status:'retry',retry_after_seconds:Math.ceil(retry/1000)};
      }
      return response.json();
    })()]);
  } finally {
    clearTimeout(timer);
  }
}

function createBrowserBatch(factory) {
  const uuid=()=>crypto.randomUUID();
  return createReceiptBatchClient({
    outbox:createReceiptOutbox({indexedDB:factory,keyRange:globalThis.IDBKeyRange,uuid}),uuid,
    online:()=>navigator.onLine,
    transport:args=>request('chinchiro_start_batch_v1',args,true),
    onError:rankingError,
  });
}

// Starts and confirmed results have separate keys. A late start acknowledgement
// must never erase a result that was saved while the request was in flight.
export function createRankingClient({send = request, storage, newId = () => crypto.randomUUID(),
  enableBatch = batchNewStartsEnabled, batch, staging, legacyStaging, now = Date.now,
  legacyLocks = globalThis.navigator?.locks, host = globalThis.window, report = rankingError} = {}) {
  const browserBatch = batch === undefined && (globalThis.location?.origin === "https://chameleonjp-lab.github.io" || globalThis.location?.origin === "https://chameleonjp.com");
  const browserLegacy = legacyStaging === undefined && (globalThis.location?.origin === "https://chameleonjp-lab.github.io" || globalThis.location?.origin === "https://chameleonjp.com");
  const browserStaging = staging === undefined && (browserBatch || !!batch);
  let browserUnavailable = false, storageRetry = null, batchPumpStarted = false;
  const legacy = 'otoshidama.pending.v1.';
  const newer = 'otoshidama.pending.receipts.v2.';
  const pending = new Map();
  const active = new Map();
  const v2Receipts = new Set();
  const v1Receipts = new Set();
  const due = new Map();
  const attempts = new Map();
  const durableLegacyStarts = new Set();
  const backedLegacy = new Map(), legacyStartedAt = new Map(), acceptedHere = new Set();
  let legacyRecovery;
  let legacyTimer = null;
  let nextLegacyAutoSend=0, drainingLegacyTimer=false;
  const legacyFailureKey = playId => 'otoshidama.legacy-start-backoff.'+playId;
  function legacyRetryAt(playId) {
    let value=backedLegacy.get(playId)?.retryAt??0;
    try {
      const stored=Number(storage?.getItem(legacyFailureKey(playId)));
      if(Number.isSafeInteger(stored))value=Math.max(value,stored);
    } catch {}
    return Number.isSafeInteger(value)&&value>now()&&value<=now()+3_600_000?value:0;
  }
  async function recordLegacyRetry(playId,at) {
    try { storage?.setItem(legacyFailureKey(playId),String(at)); } catch {}
    const row=backedLegacy.get(playId);
    if(row) {
      backedLegacy.set(playId,{...row,retryAt:at});
      try { await legacyStaging.defer(playId,at); } catch(error) { report(error); }
    }
  }
  function observeLegacy(row) {
    const id=row.p_play_id;
    const previous=backedLegacy.get(id);
    backedLegacy.set(id,{...row,retryAt:Math.max(row.retryAt??0,previous?.retryAt??0)});
  }
  function recoverLegacy() {
    if(!legacyStaging) return;
    if(!legacyRecovery) legacyRecovery=(async()=>{
      try {
        for(const row of await legacyStaging.list()) {
          const id=row?.p_play_id;
          if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id) ||
             !Number.isSafeInteger(row.startedAt) || row.startedAt<0 || acceptedHere.has(id)) continue;
          observeLegacy(row);
          v1Receipts.add(id);
          const key=legacy+'start.'+id;
          if(!pending.has(key)) pending.set(key,{p_play_id:id});
        }
      } catch(error) { report(error); }
    })().finally(()=>{legacyRecovery=null;});
    return legacyRecovery;
  }
  function remember(key, payload) {
    pending.set(key,payload);
    try {
      if(storage) {
        storage.setItem(key,JSON.stringify(payload));
        if(key.startsWith(legacy+'start.')) durableLegacyStarts.add(key);
      }
    } catch(error) { report(error); }
  }
  function forget(key, snapshot) {
    pending.delete(key);due.delete(key);attempts.delete(key);durableLegacyStarts.delete(key);
    try {
      if(!snapshot || storage?.getItem(key)===snapshot.raw) storage?.removeItem(key);
    } catch(error) { report(error); }
  }
  function recover() {
    try {
      for(let i=0;i<storage?.length;i++){
        const key=storage.key(i);
        const prefix=key?.startsWith(legacy)?legacy:key?.startsWith(newer)?newer:null;
        if(!prefix) continue;
        try {
          const value=JSON.parse(storage.getItem(key));
          if(value?.p_play_id && key.endsWith('.'+value.p_play_id)){
            pending.set(key,value);
            if(key.startsWith(legacy+'start.')) durableLegacyStarts.add(key);
            (prefix===newer?v2Receipts:v1Receipts).add(value.p_play_id);
          }
        } catch(error) { report(error); }
      }
    } catch(error) { report(error); }
  }
  function scheduleLegacyRetry() {
    if(typeof host?.setTimeout!=='function'||typeof host.clearTimeout!=='function') return;
    if(legacyTimer!==null) host.clearTimeout(legacyTimer);
    legacyTimer=null;
    if(drainingLegacyTimer||host.navigator?.onLine===false||host.document?.hidden) return;
    let next=Infinity;
    for(const [key,value] of pending) {
      if(!key.startsWith(legacy+'start.')||active.has(key)) continue;
      const at=Math.max(due.get(key)??0,legacyRetryAt(value.p_play_id));
      if(at>0) next=Math.min(next,at);
    }
    if(!Number.isFinite(next)) return;
    legacyTimer=host.setTimeout(async()=>{
      legacyTimer=null;
      if(host.navigator?.onLine===false||host.document?.hidden) return;
      const ready=[...pending].filter(([key])=>key.startsWith(legacy+'start.')&&!active.has(key))
        .map(([key,value])=>({key,value,at:Math.max(due.get(key)??0,legacyRetryAt(value.p_play_id))}))
        .filter(entry=>entry.at>0&&entry.at<=now()).sort((a,b)=>a.at-b.at);
      if(!ready.length) {scheduleLegacyRetry();return;}
      const {key,value}=ready[0];
      drainingLegacyTimer=true;
      nextLegacyAutoSend=now()+5_000;
      try {
        let acknowledgedHere=false;
        await deliver(key,false,()=>{acknowledgedHere=true;});
        // Only the tab which got the acknowledgement advances that result.
        if(acknowledgedHere) {
          recover();
          await deliver(legacy+'result.'+value.p_play_id);
        }
      } finally {
        drainingLegacyTimer=false;
        scheduleLegacyRetry();
      }
    },Math.max(0,Math.max(next,nextLegacyAutoSend)-now()));
  }
  const isV2=key=>key.startsWith(newer);
  function deliver(key, urgent = false, onStartAccepted) {
    if(active.has(key)) return active.get(key);
    const value=pending.get(key);
    if(!value) return Promise.resolve(true);
    const v2=isV2(key);
    const isStart=key.startsWith((v2?newer:legacy)+'start.');
    const sharedDue=!v2&&isStart?legacyRetryAt(value.p_play_id):0;
    if(sharedDue>0) due.set(key,Math.max(due.get(key)??0,sharedDue));
    if((due.get(key)??0)>now()) return Promise.resolve(false);
    const attempt=async()=>{
      let snapshot, row;
      if(!v2&&isStart) {
        const id=value.p_play_id;
        if(legacyStaging && (legacyStartedAt.has(id) || backedLegacy.has(id))) try {
          row=await legacyStaging.get(id);
          if(!row && backedLegacy.has(id)) {
            acceptedHere.add(id);backedLegacy.delete(id);legacyStartedAt.delete(id);
            forget(key,{raw:null});return true;
          }
          if(!row&&!durableLegacyStarts.has(key)) {
            row=await legacyStaging.save({p_play_id:id,startedAt:legacyStartedAt.get(id)});
          }
          if(row) observeLegacy(row);
        } catch(error) {
          report(error);
          if(backedLegacy.has(id)) {
            // A read failure can hide a later deadline written by another tab.
            // Keep the known receipt pending and retry its read, not its send.
            due.set(key,Math.max(due.get(key)??0,now()+5000));
            return false;
          }
        }
        const hold=legacyRetryAt(id);
        if(hold>0) {due.set(key,hold);return false;}
        try { snapshot={raw:storage?.getItem(key)??null}; } catch {snapshot={};}
        if(durableLegacyStarts.has(key) && snapshot.raw===null && !row) {
          forget(key,snapshot);return true;
        }
        // The previous deadline has been consumed. Terminal responses must not
        // schedule another automatic send; transient errors set a new deadline.
        due.delete(key);
      }
      if(v2 && !batch) { report(new Error('Receipt outbox unavailable')); return false; }
      if(isStart && v2) {
        if(staging) {
          let startedAt=value.startedAt;
          try { startedAt=(await staging.save({p_play_id:value.p_play_id,startedAt})).startedAt; }
          catch(error){report(error);}
          await batch.append(value.p_play_id,startedAt);
          // Deletion only after the main journal has durably accepted the original ID.
          try { await staging.remove(value.p_play_id); } catch(error) { report(error); }
        } else {
          await batch.append(value.p_play_id,value.startedAt);
        }
        forget(key); // Durable IndexedDB receipt, not merely an in-memory send.
        return true;
      }
      if(!isStart) {
        if(!await deliver((v2?newer:legacy)+'start.'+value.p_play_id,urgent)) return false;
        if(v2) {
          const ok=urgent ? await batch.ensureReceipt(value.p_play_id) : (await batch.getStatus(value.p_play_id)).accepted;
          if(!ok) return false;
        }
      }
      const ok=await send(isStart?'chinchiro_start_v1':'chinchiro_finish_v1',value);
      if(ok) {
        forget(key,snapshot);
        if(!v2&&isStart) {
          const id=value.p_play_id;
          acceptedHere.add(id);
          legacyStartedAt.delete(id);backedLegacy.delete(id);
          if(row) try { await legacyStaging.ack(id,row.retryAt??0); } catch(error) { report(error); }
          try { storage?.removeItem(legacyFailureKey(value.p_play_id)); } catch {}
          onStartAccepted?.();
        }
      }
      return ok;
    };
    async function onAttemptError(error) {

      if(v2)report(error);
      if(!v2&&isStart) {
        const n=(attempts.get(key)??0)+1;attempts.set(key,n);
        const suggested=Number(error?.retryAfterMs);
        const backoff=5_000*2**Math.min(6,n);
        const at=Math.max(legacyRetryAt(value.p_play_id),
          now()+Math.max(Math.min(300_000,backoff),Number.isFinite(suggested)?Math.min(3_600_000,suggested):0));
        due.set(key,at);
        await recordLegacyRetry(value.p_play_id,at);
      }
      return false;

    }
    const run=()=>attempt().catch(onAttemptError);
    const p=Promise.resolve().then(async()=>{
      if(v2||!isStart||typeof legacyLocks?.request!=='function')return run();
      let started=false;
      try {
        return await legacyLocks.request('otoshidama.legacy-start.'+value.p_play_id,
          {mode:'exclusive',ifAvailable:true},lock=>{
            if(!lock) {
              if(due.has(key)) due.set(key,now()+5_000);
              return false;
            }
            started=true;
            return run();
          });
      } catch(error) {
        if(!started&&['SecurityError','NotSupportedError'].includes(error?.name)) return run();
        return onAttemptError(error);
      }
    }).then(ok=>{
      if(v2&&!ok) {
        const n=(attempts.get(key)??0)+1;attempts.set(key,n);
        due.set(key,now()+Math.min(300_000,5_000*2**Math.min(6,n)));
      }
      return ok;
    }).finally(()=>{
      active.delete(key);
      if(!v2&&isStart) scheduleLegacyRetry();
    });
    active.set(key,p);
    return p;
  }
  recover();
  function usedBefore() {
    try{return storage?.getItem(v2Marker)==='1';}catch{return false;}
  }
  async function retry(receiptOnly=false) {
    recover();
    if(!receiptOnly && legacyStaging) await recoverLegacy();
    return Promise.all([...pending.keys()].filter(key=>!receiptOnly||isV2(key)).map(key=>deliver(key)))
      .finally(()=>{if(!receiptOnly) scheduleLegacyRetry();});
  }
  async function pump(early=false) {
    if(staging) {
      try {
        const staged=await staging.list();
        for(const row of staged) v2Receipts.add(row.p_play_id);
        await staging.transferAll(batch);
      } catch(error) {report(error);}
    }
    await retry(true);await batch.flush(early);await retry(true);
  }
  function startBatchPump() {
    if(batchPumpStarted||!batch||!host||!(enableBatch||usedBefore()||v2Receipts.size||staging))return;
    batchPumpStarted=true;
    host.setInterval(()=>void pump(),5_000);
    host.addEventListener('pagehide',()=>void batch.flush(true));
    host.addEventListener('online',()=>void pump());
    host.document?.addEventListener('visibilitychange',()=>{
      if(host.document.hidden)void batch.flush(true);else void pump();
    });
    void pump();
  }
  function discoverStorage() {
    if(!browserBatch&&!browserStaging&&!browserLegacy){startBatchPump();return;}
    try {
      const factory=globalThis.indexedDB;
      if(factory) {
        if(browserBatch&&!batch) batch=createBrowserBatch(factory);
        if(browserStaging&&batch&&!staging) staging=createStaging(factory);
        if(browserLegacy&&!legacyStaging) legacyStaging=createStaging(factory,'chinchiro-legacy-start-staging-v1');
      }
      browserUnavailable=false;
      startBatchPump();
    } catch(error) {
      browserUnavailable=true;
      report(error);
      if(storageRetry===null&&typeof host?.setTimeout==='function') {
        storageRetry=host.setTimeout(()=>{storageRetry=null;discoverStorage();},30_000);
      }
    }
  }
  discoverStorage();
  return {
    start() {
      const id=newId();
      if(enableBatch && batch) {
        try { storage?.setItem(v2Marker,'1'); } catch(error) { report(error); }
        const key=newer+'start.'+id;
        v2Receipts.add(id);
        remember(key,{p_play_id:id,startedAt:now()});
        void deliver(key);
      } else {
        const key=legacy+'start.'+id;
        v1Receipts.add(id);
        remember(key,{p_play_id:id});
        if(!durableLegacyStarts.has(key))legacyStartedAt.set(id,now());
        void deliver(key);
      }
      return id;
    },
    async finish(id, name, record) {
      let v2=v2Receipts.has(id);
      if(!v2&&!v1Receipts.has(id)&&browserUnavailable&&(enableBatch||usedBefore()||v2Receipts.size)) return false;
      if(!v2 && !v1Receipts.has(id) && batch && (enableBatch||usedBefore()||staging)) {
        try {
          const held=await staging?.get?.(id);
          if(held) {
            v2=true;
            v2Receipts.add(id);
            await batch.append(id,held.startedAt);
          } else {
            v2=(await batch.getStatus(id)).known;
          }
        }
        catch(error) { report(error); return false; }
      }
      const key=(v2?newer:legacy)+'result.'+id;
      if(!pending.has(key)) remember(key,{
        p_play_id:id,p_name:name,p_wins:record.wins,p_losses:record.losses,p_draws:record.draws,
        p_streak:record.maxStreak,p_single:String(record.maxSingleWin),
        p_winnings:String(record.winnings),p_loss:String(-record.lossAmount)
      });
      return deliver(key,true);
    },
    retry,
    // The old-domain page has no game loop. Wait for both local queues once
    // without creating a play, bypassing a server retry delay or clearing storage.
    async retryBeforeMove() {
      recover();
      if (legacyStaging) await recoverLegacy();
      await Promise.all([...pending.keys()].filter(key=>!isV2(key)).map(key=>deliver(key)));
      if (!batch) return;
      if (staging) await staging.transferAll(batch);
      await Promise.all([...pending.keys()].filter(key=>key.startsWith(newer+'start.')).map(key=>deliver(key)));
      await batch.flush(true);
      await retry(true);
    },
  };
}
