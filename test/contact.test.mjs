import test from 'node:test';
import assert from 'node:assert/strict';
import {createSimulation} from '../src/dice/dice-physics.js';

test('the physical roll produces timed material contacts and quiet corner sounds',()=>{
  const events=[];
  let seed=83;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const sim=createSimulation(random,(strength,kind,pan,time)=>events.push({strength,kind,pan,time}));
  sim.toss();
  assert.equal(events.length,0);
  let result;
  for(let i=0;i<1300 && !result;i++)result=sim.advance();
  assert.ok(result);
  assert.deepEqual(new Set(events.map(e=>e.kind)),new Set(['base','wall','dice','roll']));
  assert.ok(events.every((e,i)=>e.strength>0 && e.strength<=1 && Number.isFinite(e.pan) && e.time>0 && (!i||e.time>=events[i-1].time)));
  assert.ok(events.some(e=>e.kind==='roll' && e.strength<.5));
});
