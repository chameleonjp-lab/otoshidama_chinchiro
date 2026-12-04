import { FX_CATALOG, TOTAL_FX_PATTERNS, pickFxPattern } from '../src/effects/fx-director.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initialPurse, grandmaFunds, role, noRole, roleMultiplier, settle,
  newRecord, recordRound, summarizeRecord, rateTierFor, debtTierFor,
  wagerSteps, readWager, adjustWager
} from '../src/game/rules.js';
import {
  DIALOGUE_BANK, TOTAL_DIALOGUE_COUNT, dialogueForRate,
  dialogueForStreak, dialogueForGoodRoll, dialogueForMiss, dialogueForDebt,
  dialogueForRound, endingDialogue
} from '../src/game/dialogue.js';
import { TITLES, selectTitle, resultThemeFor } from '../src/game/titles.js';
import { ROLE_PATTERNS, WIN_PATTERNS, DEBT_PATTERNS, visualSpecForPattern, celebrationFor } from '../src/effects/celebration.js';

test('default Chinchiro multiplier rules settle 5x/3x/2x/1x and allow negative debt on multiplier loss', () => {
  const pinzoro = role([1, 1, 1]);
  const zorome6 = role([6, 6, 6]);
  const shigoro = role([4, 5, 6]);
  const hifumi = role([1, 2, 3]);
  const eye4 = role([2, 2, 4]);

  assert.equal(roleMultiplier(pinzoro), 5);
  assert.equal(roleMultiplier(zorome6), 3);
  assert.equal(roleMultiplier(shigoro), 2);
  assert.equal(roleMultiplier(hifumi), 2);
  assert.equal(roleMultiplier(eye4), 1);

  // Pinzoro 5x win
  const r1 = settle(3_000n, 1_000n, pinzoro, eye4);
  assert.equal(r1.outcome, 1);
  assert.equal(r1.multiplier, 5);
  assert.equal(r1.difference, 5_000n);
  assert.equal(r1.purse, 8_000n);
  assert.equal(r1.inDebt, false);
  assert.equal(r1.debt, 0n);

  // Hifumi 2x loss exceeds purse -> negative debt (-1,000n), no 0n clamp
  const r2 = settle(3_000n, 2_000n, hifumi, eye4);
  assert.equal(r2.outcome, -1);
  assert.equal(r2.multiplier, 2);
  assert.equal(r2.purse, -1_000n);
  assert.equal(r2.difference, -4_000n);
  assert.equal(r2.clamped, false);
  assert.equal(r2.inDebt, true);
  assert.equal(r2.debt, 1_000n);
  assert.equal(r2.debtTier.key, 'd2');

  // Grandma Pinzoro 5x on 3,000n all-in -> -12,000n debt (D3)
  const rDebt3 = settle(3_000n, 3_000n, eye4, pinzoro);
  assert.equal(rDebt3.purse, -12_000n);
  assert.equal(rDebt3.debt, 12_000n);
  assert.equal(rDebt3.debtTier.key, 'd3');

  // Grandma Pinzoro 5x on 1,000,000n all-in -> -4,000,000n debt (D5)
  const rDebt5 = settle(1_000_000n, 1_000_000n, eye4, pinzoro);
  assert.equal(rDebt5.purse, -4_000_000n);
  assert.equal(rDebt5.debt, 4_000_000n);
  assert.equal(rDebt5.debtTier.key, 'd5');
  assert.equal(rDebt5.debtTier.level, 5);

  // Negative purse safety in wager helpers
  assert.deepEqual(wagerSteps(-12_000n), [100n]);
  assert.equal(readWager('100', -12_000n), null);
  assert.equal(adjustWager('100', -12_000n, 100n), 100n);

  // Zorome 3x vs Hifumi -> max(3, 2) = 3x
  const r3 = settle(10_000n, 1_000n, zorome6, hifumi);
  assert.equal(r3.multiplier, 3);
  assert.equal(r3.difference, 3_000n);

  // Optional flat 1x mode
  const r4 = settle(3_000n, 1_000n, pinzoro, eye4, 'flat');
  assert.equal(r4.multiplier, 1);
  assert.equal(r4.difference, 1_000n);
});

test('detailed record tracks streaks, best role, max single win, debt, and bankruptcy', () => {
  const rec = newRecord();
  const res1 = settle(3_000n, 1_000n, role([4, 5, 6]), role([2, 2, 3]));
  recordRound(rec, res1, { wager: 1_000n, childRole: role([4, 5, 6]), grandRole: role([2, 2, 3]), allIn: false });
  const res2 = settle(res1.purse, 5_000n, role([1, 1, 1]), noRole);
  recordRound(rec, res2, { wager: 5_000n, childRole: role([1, 1, 1]), grandRole: noRole, allIn: true });

  const sum = summarizeRecord(rec);
  assert.equal(sum.rounds, 2);
  assert.equal(sum.wins, 2);
  assert.equal(sum.maxStreak, 2);
  assert.equal(sum.bestRole.name, 'ピンゾロ');
  assert.equal(sum.maxSingleWin, 25_000n);
  assert.equal(sum.allInWins, 1);
  assert.equal(rateTierFor(3_000n, 3_000n), 'allin');
  assert.equal(rateTierFor(1_000_000n, 2_000_000n), 'vip');

  // Debt tracking in recordRound
  const recDebt = newRecord();
  const resDebt = settle(3_000n, 3_000n, role([2, 2, 4]), role([1, 1, 1]));
  recordRound(recDebt, resDebt, { wager: 3_000n, childRole: role([2, 2, 4]), grandRole: role([1, 1, 1]), allIn: true });
  const sumDebt = summarizeRecord(recDebt);
  assert.equal(sumDebt.inDebt, true);
  assert.equal(sumDebt.debt, 12_000n);
  assert.equal(sumDebt.lossAmount, 15_000n);
  assert.equal(sumDebt.minPurse, -12_000n);
  assert.equal(debtTierFor(-120_000_000n).level, 7);
});

test('all 440 situation dialogues exist (400 core + 40 debt) and return valid grandchild/grandma pairs', () => {
  assert.equal(TOTAL_DIALOGUE_COUNT, 440);
  assert.equal(DIALOGUE_BANK.rate_low.length, 20);
  assert.equal(DIALOGUE_BANK.rate_allin.length, 20);
  assert.equal(DIALOGUE_BANK.good_child.length, 50);
  assert.equal(DIALOGUE_BANK.good_grand.length, 50);
  assert.equal(DIALOGUE_BANK.miss_throw.length, 50);
  assert.equal(DIALOGUE_BANK.miss_lose.length, 50);
  assert.equal(DIALOGUE_BANK.debt_low.length, 15);
  assert.equal(DIALOGUE_BANK.debt_mid.length, 13);
  assert.equal(DIALOGUE_BANK.debt_high.length, 12);

  for (const pair of [
    dialogueForRate('high'),
    dialogueForStreak(8),
    dialogueForGoodRoll(true),
    dialogueForMiss(true),
    dialogueForDebt(500n),
    dialogueForDebt(-50_000n),
    dialogueForDebt(-5_000_000n),
    dialogueForRound({ outcome: -1, streak: 0, loseStreak: 1, rateTier: 'allin', allIn: true, bankrupt: false, purse: -12_000n }),
    endingDialogue(-4_000_000n, { bankrupt: false }, { name: '百万借金の伝説カモ' })
  ]) {
    assert.ok(pair.child.length > 0 && pair.grand.length > 0);
  }
});

test('all 560 titles exist (400 under-1M + 100 1M-to-20M+ + 60 debt D1-D3) and match themes accurately', () => {
  assert.equal(TITLES.length, 560);
  const ids = new Set(TITLES.map(t => t.id));
  assert.equal(ids.size, 560);

  const under1M = TITLES.filter(t => t.cat.startsWith('A') || t.cat.startsWith('B'));
  const over1M = TITLES.filter(t => t.cat.startsWith('C'));
  const debtTitles = TITLES.filter(t => t.cat.startsWith('D'));
  assert.equal(under1M.length, 400);
  assert.equal(over1M.length, 100);
  assert.equal(debtTitles.length, 60);

  assert.equal(resultThemeFor(-4_000_000n, false).key, 'debt_hell');
  assert.equal(resultThemeFor(-12_000n, false).key, 'debt');
  assert.equal(resultThemeFor(0n, false).key, 'bust');
  assert.equal(resultThemeFor(2_500n, false).key, 'loss');
  assert.equal(resultThemeFor(5_000n, false).key, 'small');
  assert.equal(resultThemeFor(50_000n, false).key, 'mid');
  assert.equal(resultThemeFor(500_000n, false).key, 'high');
  assert.equal(resultThemeFor(5_000_000n, false).key, 'million');
  assert.equal(resultThemeFor(25_000_000n, true).key, 'legend');

  const tD1 = selectTitle(-3_000n, { rounds: 1, wins: 0, losses: 1, draws: 0, winRateNum: 0, lastAllIn: true });
  const tD2 = selectTitle(-50_000n, { rounds: 3, wins: 1, losses: 2, draws: 0, winRateNum: 33.3, lastMultiplier: 5 });
  const tD3 = selectTitle(-4_000_000n, { rounds: 5, wins: 3, losses: 2, draws: 0, winRateNum: 60, lastMultiplier: 5, lastAllIn: true });
  const tBust = selectTitle(0n, { rounds: 1, wins: 0, losses: 1, draws: 0, winRateNum: 0 });
  const tLegend = selectTitle(25_000_000n, { rounds: 8, wins: 8, losses: 0, draws: 0, winRateNum: 100, maxStreak: 8, bankrupt: true });
  assert.equal(tD1.cat, 'D1');
  assert.ok(tD1.id >= 501 && tD1.id <= 520);
  assert.equal(tD2.cat, 'D2');
  assert.ok(tD2.id >= 521 && tD2.id <= 540);
  assert.equal(tD3.cat, 'D3');
  assert.ok(tD3.id >= 541 && tD3.id <= 560);
  assert.equal(tBust.cat, 'A1');
  assert.equal(tLegend.cat, 'C3');
});

test('visual effects catalog covers 3x expanded 126 role + 30 win + 21 debt = 177 patterns', () => {
  const roleCount = Object.values(ROLE_PATTERNS).reduce((s, a) => s + a.length, 0);
  const debtCount = Object.values(DEBT_PATTERNS).reduce((s, a) => s + a.length, 0);
  assert.equal(roleCount, 126);
  assert.equal(WIN_PATTERNS.length, 30);
  assert.equal(debtCount, 21);
  assert.equal(new Set(Object.values(ROLE_PATTERNS).flat()).size, 126);
  assert.equal(new Set(WIN_PATTERNS).size, 30);
  assert.equal(new Set(Object.values(DEBT_PATTERNS).flat()).size, 21);

  // Verify visual variety across same-category patterns (e.g. normal 18 patterns use diverse bg/center/emitter combos)
  const normalSpecs = new Set(ROLE_PATTERNS.normal.map(n => {
    const s = visualSpecForPattern(n, 'role');
    return `${s.bg}|${s.center}|${s.emitter}`;
  }));
  assert.ok(normalSpecs.size >= 12, `Expected >=12 distinct visual combos in normal, got ${normalSpecs.size}`);

  assert.ok(celebrationFor(1, 1) !== null);
  assert.ok(celebrationFor(5, 5).count <= 220);
});

test('fx-director provides all 17 situations x 4 patterns = 68 patterns including debt_crash', () => {
  assert.equal(Object.keys(FX_CATALOG).length, 17);
  assert.equal(TOTAL_FX_PATTERNS, 68);
  for (const [k, list] of Object.entries(FX_CATALOG)) {
    assert.equal(list.length, 4, `${k} must have 4 patterns`);
  }
  const p1 = pickFxPattern('debt_crash', 'normal');
  const p2 = pickFxPattern('debt_crash', 'normal');
  assert.notEqual(p1.id, p2.id);
});
