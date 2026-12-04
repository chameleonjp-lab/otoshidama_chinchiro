import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adjustWager,readWager,wagerSteps} from '../src/game/rules.js';

test('steps change at each exact purse boundary in both directions',()=>{
  const levels=[
    [100n,[100n]],
    [10_000n,[100n,1_000n]],
    [100_000n,[1_000n,10_000n]],
    [1_000_000n,[100_000n]],
    [10_000_000n,[100_000n,1_000_000n]]
  ];
  for(const [index,[boundary,units]] of levels.entries()){
    assert.deepEqual(wagerSteps(boundary),units);
    assert.deepEqual(wagerSteps(boundary+100n),units);
    if(index>0)assert.deepEqual(wagerSteps(boundary-100n),levels[index-1][1]);
  }
});
test('adjusting retains the hundreds digit and stops at the available amount',()=>{
  const purse=10_000_300n;
  assert.equal(adjustWager('100',purse,1_000_000n),1_000_100n);
  assert.equal(adjustWager('1,000,100',purse,-1_000_000n),100n);
  assert.equal(adjustWager('200',purse,-100_000n),100n);
  assert.equal(adjustWager('9,999,900',purse,100_000n),purse);
  assert.equal(adjustWager('10,000,300',purse,1_000_000n),purse);
  assert.equal(adjustWager('',purse,100_000n),100n);
});
test('direct entry and formatted full amounts use the same hundred-yen rule',()=>{
  const purse=20_002_900n;
  for(const input of ['20,002,900','２０００２９００','２０，００２，９００'])assert.equal(readWager(input,purse),purse);
  assert.equal(readWager('100',purse),100n);
  for(const input of ['20,002,901','20,003,000','10,00','1,,000','-100','9e5',''])assert.equal(readWager(input,purse),null);
});
