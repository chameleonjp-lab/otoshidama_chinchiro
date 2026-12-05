export const gameSlug = 'otoshidama_chinchiro';
export const gameUrl = 'https://chameleonjp-lab.github.io/' + gameSlug + '/';
export const rankingUrl = 'https://chameleonjp-lab.github.io/chameleonjp_lab/ranking.html?game=' + gameSlug;
const endpoint = 'https://mlpnjgezrnhdxsxolyzj.supabase.co/rest/v1/rpc/';
const publishableKey = 'sb_publishable_drzcy0v97knU6FgjqSgBHw_0A9XPdFM';

export function shareUrl(title, settlement) {
  const text = [title, settlement, '#お年玉チンチロ', gameUrl].join('\n');
  return 'https://twitter.com/intent/tweet?' + new URLSearchParams({text});
}

async function request(name, args) {
  const response = await fetch(endpoint + name, {
    method: 'POST', credentials: 'omit', redirect: 'error', keepalive: true,
    headers: { apikey: publishableKey, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(8000), body: JSON.stringify(args)
  });
  return response.ok && await response.json() === true;
}

// Starts and confirmed results have separate keys. A late start acknowledgement
// must never erase a result that was saved while the request was in flight.
export function createRankingClient({send = request, storage, newId = () => crypto.randomUUID()} = {}) {
  const prefix = 'otoshidama.pending.v1.';
  const pending = new Map();
  const active = new Map();
  function remember(key, value) {
    pending.set(key, value);
    try { storage?.setItem(prefix + key, JSON.stringify(value)); } catch {}
  }
  function deliver(key) {
    if (active.has(key)) return active.get(key);
    const value = pending.get(key);
    if (!value) return Promise.resolve(true);
    const operation = (async () => {
      const start = key.startsWith('start.');
      if (!start && !await deliver('start.' + value.p_play_id)) return false;
      if (!await send(start ? 'lab_record_play_start_v1' : 'chinchiro_finish_v1', value)) return false;
      pending.delete(key);
      try { storage?.removeItem(prefix + key); } catch {}
      return true;
    })().catch(() => false).finally(() => active.delete(key));
    active.set(key, operation);
    return operation;
  }
  function retry() {
    try {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key?.startsWith(prefix)) {
          const entry = JSON.parse(storage.getItem(key));
          if (entry && key.endsWith('.' + entry.p_play_id)) pending.set(key.slice(prefix.length), entry);
        }
      }
    } catch {}
    return Promise.all(Array.from(pending.keys(), deliver));
  }
  return {
    start() {
      const id = newId();
      remember('start.' + id, { p_play_id: id, p_game_slug: gameSlug });
      void deliver('start.' + id);
      return id;
    },
    finish(id, name, record) {
      const key = 'result.' + id;
      if (!pending.has(key)) remember(key, {
        p_play_id: id, p_name: name, p_wins: record.wins, p_losses: record.losses, p_draws: record.draws,
        p_streak: record.maxStreak, p_single: String(record.maxSingleWin),
        p_winnings: String(record.winnings), p_loss: String(-record.lossAmount)
      });
      return deliver(key);
    },
    retry
  };
}
