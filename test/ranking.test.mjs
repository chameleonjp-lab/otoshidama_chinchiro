import test from 'node:test';
import assert from 'node:assert/strict';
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

test('home and result buttons open X on click with the current result and a single game URL', async () => {
  const { bindShareButtons } = await import('../src/ui/share.js');
  const { setLang } = await import('../src/i18n/index.js');
  setLang('ja');
  const ui = {
    homeShare: new EventTarget(), resultShare: new EventTarget(),
    endHeading: {textContent: '最初の称号'}, netMoney: {textContent: '±0円'}
  };
  const calls = [];
  bindShareButtons(ui, (url, target, features) => {
    const parsed = new URL(url);
    assert.equal(parsed.origin + parsed.pathname, 'https://twitter.com/intent/tweet');
    assert.deepEqual([target, features], ['_blank', 'noopener,noreferrer']);
    calls.push(parsed.searchParams.get('text').split('\n'));
  });
  ui.homeShare.dispatchEvent(new Event('click'));
  ui.endHeading.textContent = '二連続オールインの生還者';
  ui.netMoney.textContent = '＋33,000円';
  ui.resultShare.dispatchEvent(new Event('click'));
  assert.deepEqual(calls, [
    ['お年玉チンチロ', '#お年玉チンチロ', gameUrl],
    ['二連続オールインの生還者', '最終精算 ＋33,000円', '#お年玉チンチロ', gameUrl]
  ]);
});
