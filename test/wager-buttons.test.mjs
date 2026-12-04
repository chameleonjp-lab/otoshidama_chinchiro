import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bindWagerButton} from '../src/ui/wager-buttons.js';
import {adjustWager} from '../src/game/rules.js';

function control(){
  let stake=100n;
  const button={disabled:false,getBoundingClientRect:()=>({left:0,right:85,top:0,bottom:44})};
  bindWagerButton(button,()=>{stake=adjustWager(stake,3_000n,100n);});
  const finger={isPrimary:true,button:0,pointerType:'touch',pointerId:12,clientX:30,clientY:20,timeStamp:100};
  return {button,finger,amount:()=>stake};
}
test('one lift changes the stake, with or without a later native click',()=>{
  const {button,finger,amount}=control();
  for(let i=1;i<=4;i++){
    button.onpointerdown(finger);button.onpointerup(finger);
    if(i%2)button.onclick({...finger,detail:1,timeStamp:130});
    assert.equal(amount(),100n*BigInt(i+1));
  }
  button.onclick({timeStamp:1200,detail:1});
  assert.equal(amount(),600n);
});
test('sliding, releasing outside and cancelling do not adjust the stake',()=>{
  const {button,finger,amount}=control();
  button.onpointerdown(finger);button.onpointermove({...finger,clientY:35});button.onpointerup(finger);button.onclick({...finger,detail:1});
  button.onpointerdown(finger);button.onpointerup({...finger,clientX:95});button.onclick({...finger,detail:1});
  button.onpointerdown(finger);button.onpointercancel(finger);button.onclick({...finger,detail:1});
  assert.equal(amount(),100n);
});
test('mouse, keyboard and assistive clicks remain available; disabled buttons do nothing',()=>{
  const {button,finger,amount}=control();
  button.onpointerdown({...finger,pointerType:'mouse'});button.onpointerup({...finger,pointerType:'mouse'});button.onclick({...finger,pointerType:'mouse',detail:1});
  button.onclick({detail:0});button.onclick({detail:0});
  assert.equal(amount(),400n);
  button.disabled=true;button.onpointerdown(finger);button.onpointerup(finger);button.onclick({detail:0});
  assert.equal(amount(),400n);
});
