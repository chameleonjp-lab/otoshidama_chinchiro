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
  assert.deepEqual(calls.map(c=>c[0]),['lab_record_play_start_v1','chinchiro_finish_v1']);
  assert.equal(calls[1][1].p_loss,'-1000');
  assert.equal(calls[1][1].p_play_id,id);
  assert.equal(data.size,0);
});
test('X compose includes four lines with one canonical game URL', () => {
  const link = new URL(shareUrl('お年玉見習い','最終精算 −1,000円'));
  assert.deepEqual(link.searchParams.get('text').split('\n'),['お年玉見習い','最終精算 −1,000円','#お年玉チンチロ',gameUrl]);
});
