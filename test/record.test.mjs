import test from 'node:test';
import assert from 'node:assert/strict';
import {initialPurse,newRecord,recordRound,settle,summarizeRecord} from '../src/game/rules.js';

test('the score counts settled rounds, includes draws in the rate and balances the purse',()=>{
  let purse=initialPurse;
  const stats=newRecord(), high={value:5}, low={value:3};
  for(const [stake,child,grand] of [[900n,high,low],[500n,low,high],[2_000n,high,high]]){
    const result=settle(purse,stake,child,grand);
    recordRound(stats,result);purse=result.purse;
  }
  const score=summarizeRecord(stats);
  for(const [k,v] of Object.entries({rounds:3,wins:1,losses:1,draws:1,winRate:'33.3%',winnings:900n,lossAmount:500n,net:400n}))assert.equal(score[k],v);
  assert.equal(purse,initialPurse+score.net);
  assert.equal(summarizeRecord(newRecord()).winRate,'0%');
});
test('an all-in loss is recorded and an ending-sized payment is counted in full',()=>{
  const stats=newRecord();
  recordRound(stats,{outcome:-1,difference:-3_000n});
  assert.equal(summarizeRecord(stats).net,-3_000n);
  const fresh=newRecord();
  recordRound(fresh,{outcome:1,difference:20_000_000n});
  const fs=summarizeRecord(fresh);for(const [k,v] of Object.entries({rounds:1,wins:1,losses:0,draws:0,winnings:20_000_000n,lossAmount:0n,net:20_000_000n,winRate:'100%'}))assert.equal(fs[k],v);
});
