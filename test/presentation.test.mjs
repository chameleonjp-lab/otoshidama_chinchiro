import test from 'node:test';
import assert from 'node:assert/strict';
import {tiers,tierFor,commentsFor} from '../src/game/rewards.js';
import {fanfareScore} from '../src/audio/sound.js';
import {litDice,advanceStreak,celebrationFor} from '../src/effects/celebration.js';
import {role,noRole,initialPurse,grandmaFunds,readWager,settle} from '../src/game/rules.js';
test('the purse determines one of the 122 dialogue and fanfare tiers',()=>{
  const expected=[];
  for(const [first,last,step] of [[100,1000,100],[1500,5000,500],[6000,10000,1000],[20000,1000000,10000]]){
    for(let n=first;n<=last;n+=step)expected.push(BigInt(n));
  }
  assert.deepEqual(tiers.map(t=>t.amount),expected);
  assert.equal(tierFor(0n).index,-1);
  let previous=fanfareScore(-1);
  for(const [i,amount] of expected.entries()){
    assert.equal(tierFor(amount-1n).index,i-1);
    assert.equal(tierFor(amount).index,i);
    assert.equal(tierFor(amount+1n).index,i);
    const score=fanfareScore(i);
    assert.ok(score.duration>previous.duration && score.brilliance>previous.brilliance);
    assert.equal(new Set(score.events.map(e=>e.voice)).size,score.layers);
    for(const event of score.events)assert.ok(event.length>0 && event.at+event.length<=score.duration+1e-6);
    for(const sign of [-1,0,1]){const pair=commentsFor(amount,sign);assert.ok(pair.child&&pair.grand&&pair.child!==pair.grand);}
    previous=score;
  }
  assert.equal(tierFor(10n**26n).index,121);
});
test('ordinary hands highlight the pair, special hands all three dice, misses none',()=>{
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)for(let c=1;c<=6;c++){
    const faces=[a,b,c], hand=role(faces), indices=litDice(faces,hand??noRole);
    if(hand===null)assert.deepEqual(indices,[]);
    else if(hand.value>=1&&hand.value<=6){
      assert.equal(indices.length,2);assert.equal(faces[indices[0]],faces[indices[1]]);
      assert.notEqual(faces[indices[0]],hand.value);
    }else assert.deepEqual(indices,[0,1,2]);
  }
});
test('a tie or loss breaks the streak and celebration size is bounded',()=>{
  assert.deepEqual([1,1,0,1,1,-1].reduce((s,n)=>[...s,advanceStreak(s.at(-1)??0,n)],[]),[1,2,0,1,2,0]);
  assert.equal(celebrationFor(0),null);
  assert.ok(celebrationFor(1)!==null);
  assert.ok(celebrationFor(3).stars && celebrationFor(5).streamers && celebrationFor(8).gold);
  assert.ok(celebrationFor(1000).count<=220);
});

test('only a win taking net payments to twenty million ends the game',()=>{
  const hand={value:2}, other={value:1};
  const limit=grandmaFunds+initialPurse;
  assert.equal(settle(20_000_000n,100n,hand,other).bankrupt,false);
  assert.equal(settle(limit-200n,100n,hand,other).bankrupt,false);
  const exact=settle(limit-100n,100n,hand,other);
  assert.equal(exact.bankrupt,true);
  assert.equal(exact.netPaid,grandmaFunds);
  assert.equal(settle(limit-100n,100n,hand,hand).bankrupt,false);
  const loss=settle(limit-100n,500n,other,hand);
  assert.equal(settle(loss.purse,500n,hand,other).bankrupt,false);
  const wager=20_000_100n;
  assert.equal(readWager(String(wager),wager),wager);
  const over=settle(wager,wager,hand,other);
  assert.equal(over.purse,2n*wager);
  assert.equal(over.bankrupt,true);
  assert.equal(settle(wager,wager,other,hand).bankrupt,false);
});
