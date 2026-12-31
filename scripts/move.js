import {createRankingClient} from '../src/game/ranking.js';

async function move() {
  if (location.origin !== 'https://chameleonjp-lab.github.io' ||
      !/^\/otoshidama_chinchiro\/(?:index\.html)?$/.test(location.pathname)) return;
  const link = document.querySelector('[data-move-link]');
  const target = new URL('https://chameleonjp.com/otoshidama_chinchiro/');
  const languages = new Set(['ja','en','fr','es','de','pt-BR','zh-CN','zh-TW',
    'zh-Hans','zh-Hant','it','ko','ru','id','tr','th','vi']);
  let storage;
  try { storage = window.localStorage; } catch {}
  let lang = new URLSearchParams(location.search).get('lang');
  if (!languages.has(lang)) {
    try { lang = storage?.getItem('otoshidama.lang'); } catch {}
  }
  if (languages.has(lang)) target.searchParams.set('lang',lang);
  link.href = target.href;

  // A broken or blocked storage backend must never trap visitors here.
  // The normal sender retains all unacknowledged IDs after a timeout.
  let timeout;
  try {
    const ranking = createRankingClient({storage,host:null});
    await Promise.race([
      ranking.retryBeforeMove(),
      new Promise(resolve => { timeout = setTimeout(resolve, 8500); })
    ]);
  } catch {} finally {
    clearTimeout(timeout);
    location.replace(target.href);
  }
}
void move();
