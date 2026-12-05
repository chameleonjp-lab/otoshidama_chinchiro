import './audio/pachinko-fx.js';
import { el, ui } from './ui/elements.js';
import { fmtYen, yen, yenSigned } from './ui/money.js';
import { createRankingClient, shareUrl } from './game/ranking.js';
import { renderScore } from './ui/score.js';
import { translateScreen } from './ui/translations.js';
import { installTouchControls } from './ui/touch-controls.js';
import { bindWagerButton } from './ui/wager-buttons.js';
import { createDiceScene } from './dice/dice.js';
import { createSound } from './audio/sound.js';
import { tierFor } from './game/rewards.js';
import { advanceStreak, createCelebration, litDice } from './effects/celebration.js';
import {
  initialPurse, grandmaFunds, readWager, wagerSteps, adjustWager, rateTierFor, debtTierFor,
  role, noRole, roleMultiplier, settle, newRecord, recordRound, summarizeRecord
} from './game/rules.js';
import {
  prologueDialogue, dialogueForRate, dialogueForGoodRoll, dialogueForMiss,
  dialogueForRound, endingDialogue
} from './game/dialogue.js';
import { selectTitle } from './game/titles.js';
import { pickFxPattern } from './effects/fx-director.js';
import { LANGUAGES, getLang, setLang, t, tRoleName, tDebtLabel, tRoundDialogue, tEndDialogue, tSpeech } from './i18n/index.js';

installTouchControls(document, window);

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const rateLabel = tier => (t('rateLabels') || {})[tier] || tier;

let purse = initialPurse;
let displayedPurse = initialPurse;
let wager = 100n;
let round = 1;
let player = 'child';
let attempt = 0;
let state = 'bet';
let fxCustomMode = 'normal'; // default: Chinchiro multiplier
let childRole = null;
let grandRole = null;
let scene = null;
let record = newRecord();
let streak = 0;
let loseStreak = 0;
let lastOutcome = 0;
let bankruptcy = false;
let lastRateTier = 'low';
let currentAllIn = false;
let countAnimId = 0, bannerTimer = 0, smashTimer = 0, moneyTimer = 0, bankruptcyTimer = 0, fxEpoch = 0;
let storage;
try { storage = window.localStorage; } catch {}
const ranking = createRankingClient({storage});
let playId = null;
let confirmedName = '';
let sending = false;
function startPlay() {
  confirmedName = '';
  sending = false;
  ui.registrationStatus.hidden = true;
  ui.playerNameEdit.hidden = false;
  ui.playerNameKeep.textContent = t('nameKeep');
  ui.playerNameSave.disabled = ui.playerNameKeep.disabled = false;
  playId = ranking.start();
}
window.addEventListener('online', retryPending);
document.addEventListener('visibilitychange', () => { if (!document.hidden) retryPending(); });
function retryPending() {
  if (state === 'end' && confirmedName && !ui.registrationStatus.hidden && !sending) {
    void commitPlayerName(confirmedName);
  }
  void ranking.retry();
}
void ranking.retry();
let savedPlayerName = '';
try { savedPlayerName = (localStorage.getItem('otoshidama.playerName') || '').trim(); } catch {}

function syncPlayerNameUI(mode) {
  if (!ui.playerNameForm || !ui.playerNamePrinted || !ui.playerNameActions) return;
  if (mode === 'input') {
    ui.playerNameInput.value = savedPlayerName;
    ui.playerNameForm.hidden = false;
    ui.playerNamePrinted.hidden = true;
    ui.playerNameActions.hidden = true;
  } else if (mode === 'confirm') {
    ui.playerNameText.textContent = savedPlayerName;
    ui.playerNameForm.hidden = true;
    ui.playerNamePrinted.hidden = false;
    ui.playerNameActions.hidden = false;
  } else {
    ui.playerNameText.textContent = savedPlayerName;
    ui.playerNameForm.hidden = true;
    ui.playerNamePrinted.hidden = false;
    ui.playerNameActions.hidden = true;
  }
}

const sound = createSound();
const celebration = createCelebration(ui.confetti, document.querySelector('.page'), ui.fxFlash);

function showDuet(pair) {
  ui.childLine.textContent = pair.child;
  ui.grandLine.textContent = pair.grand;
  ui.speech.hidden = true;
  ui.duet.hidden = false;
}

function speech(who, line) {
  ui.duet.hidden = true;
  ui.speech.hidden = false;
  ui.speaker.textContent = who;
  ui.quote.textContent = line;
}

function setPressure(mode, text = '') {
  if (!mode) {
    delete ui.arena.dataset.pressure;
    ui.pressureBanner.hidden = true;
    ui.pressureVignette.hidden = true;
    sound.stopPressure();
    return;
  }
  ui.arena.dataset.pressure = mode;
  ui.pressureBanner.textContent = text;
  ui.pressureBanner.hidden = !text;
  ui.pressureVignette.dataset.speed = mode;
  ui.pressureVignette.hidden = false;
  sound.startPressure(mode === 'fast');
}

const FAST_MOTIONS = ['pass-lr', 'pass-rl', 'shutter-slam'];
const HEAVY_MOTIONS = ['drop-tremble', 'shutter-slam', 'slow-reveal'];
let lastMotion = '';
function pickMotionFrom(list, preferred = '') {
  if (preferred) { lastMotion = preferred; return preferred; }
  const pool = list.filter(m => m !== lastMotion);
  const src = pool.length ? pool : list;
  const chosen = src[Math.floor(Math.random() * src.length)];
  lastMotion = chosen;
  return chosen;
}


async function showPreBadge(sub, main, tone = '', ms = 820) {
  ui.preBadgeSub.textContent = sub;
  ui.preBadgeMain.textContent = main;
  if (tone) ui.preBadge.dataset.tone = tone; else delete ui.preBadge.dataset.tone;
  ui.preBadge.hidden = false;
  await sleep(ms);
  ui.preBadge.hidden = true;
}

async function playFreeze2s() {
  sound.setBgmMode('FREEZE_SILENCE', 2050);
  ui.freezeOverlay.hidden = false;
  await sleep(2000);
  ui.freezeOverlay.hidden = true;
}

async function playPushJudge() {
  sound.setBgmMode('DUCK', 2400);
  return new Promise(resolve => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      ui.pushJudgeBtn.hidden = true;
      ui.pushJudgeBtn.onclick = null;
      sound.ui('allin');
      resolve();
    };
    ui.pushJudgeBtn.hidden = false;
    ui.pushJudgeBtn.onclick = finish;
    setTimeout(finish, 1500);
  });
}

async function playPreReveal(found, child, ctrl = null) {
  let sit = 'pre_normal';
  if (!found || found.value === 0) sit = 'pre_miss';
  else if (found.value === 30) sit = 'pre_pinzoro';
  else if (found.value >= 22) sit = 'pre_zorome';
  else if (found.value === 15) sit = 'pre_shigoro';
  else if (found.value < 0) sit = 'pre_hifumi';

  // Special psychological situations override normal pre-reveal
  if (currentAllIn && !child) sit = 'allin_special';
  else if (attempt === 3 && found && found.value >= 6) sit = 'cliffhanger_3rd';
  else if (!child && childRole && childRole.value >= 15) sit = 'pressure_grandma';

  const pat = pickFxPattern(sit, fxCustomMode);
  if (!pat) return null;
  if (pat.bgmMode !== 'FREEZE_SILENCE') sound.setBgmMode(pat.bgmMode, pat.duration + 350);

  const g = pat.gimmick;
  const page = document.querySelector('.page');
  if (g === 'freeze_2s') {
    ctrl?.setTimeScale(0);
    await playFreeze2s();
    ctrl?.setTimeScale(1);
  } else if (g === 'blackout') {
    await playKakuhenBlackout();
  } else if (g === 'sakibare') {
    sound.effect('sakibare');
    celebration.pulseRing('#e63946', true);
    await showPreBadge('SAKIBARE!!', t('preSakibare'), 'red', 780);
  } else if (g === 'koban_herd') {
    sound.effect('koban_herd');
    celebration.playKobanHerd();
    await showPreBadge('GOLD RUSH!!', t('preKoban'), '', 950);
  } else if (g === 'levaburu') {
    sound.effect('levaburu');
    page?.classList.add('fx-levaburu');
    await showPreBadge('DEVICE VIBE!!', t('preLevaburu'), 'red', 920);
    page?.classList.remove('fx-levaburu');
  } else if (g === 'air_blow') {
    sound.effect('air');
    celebration.playAirStreaks();
    await showPreBadge('AIR NOTICE!!', t('preAir'), 'air', 920);
  } else if (g === 'halation') {
    sound.effect('blackout');
    page?.classList.add('fx-halation');
    await sleep(620);
    page?.classList.remove('fx-halation');
  } else if (g === 'push_judge') {
    await playPushJudge();
  } else if (g === 'countdown_321') {
    for (const n of ['3', '2', '1']) {
      sound.ui('act', { rateTier: 'high' });
      await showPreBadge('LAST CHANCE', n + '…!!', 'red', 310);
    }
  } else if (g === 'percent_badge') {
    const pct = found && found.value >= 15 ? 92 : found && found.value >= 5 ? 74 : 38;
    sound.ui('plus');
    await showPreBadge('CHANCE RATE', t('preChance', { pct }), pct >= 70 ? 'red' : '', 760);
  } else if (g === 'slow_tease' || g === 'grandma_eye') {
    await playSlowMoTease(g === 'grandma_eye' ? t('preGrandEye') : t('preFate'));
  } else if (g === 'frame_shake' || g === 'rise_su3' || g === 'illumi_full' || g === 'zoom_3step') {
    sound.effect('slowmo');
    celebration.pulseRing('#ffd60a', false);
    await showPreBadge(pat.sfx, pat.name, '', 760);
  }
  return pat;
}

async function playMultUpgrade(targetMult, epoch = fxEpoch) {
  if (targetMult <= 1) return;
  const steps = targetMult >= 5 ? [2, 3, 5] : targetMult >= 3 ? [2, 3] : [2];
  for (let i = 0; i < steps.length; i++) {
    if (epoch !== fxEpoch) return;
    const stepMult = steps[i];
    sound.effect('upgrade_step', i + 1);
    showMultSmash(stepMult, false);
    await sleep(stepMult === targetMult ? 420 : 300);
  }
}

async function playDokkunRevival() {
  sound.effect('dokkun');
  await showPreBadge('WAIT A SECOND…', 'ドックン…!!', 'red', 560);
  await playKakuhenBlackout();
  sound.effect('role', 30);
  showResultBanner('REVERSAL!! 大逆転!!', 'まだ終わっちゃいない!!', 'win', '執念の復活勝利!!', { duration: 1850, motion: 'kakuhen-zoom' });
  celebration.playRound(1, { streak: Math.max(2, streak), multiplier: 3, rateTier: 'high' });
}

async function playKakuhenBlackout() {
  sound.effect('blackout');
  ui.kakuhenBlackout.hidden = false;
  await sleep(290);
  ui.kakuhenBlackout.hidden = true;
}

async function playSlowMoTease(label = '運命の瞬間…!!') {
  sound.effect('slowmo');
  ui.slowmoText.textContent = label;
  ui.slowmoOverlay.hidden = false;
  await sleep(700);
  ui.slowmoOverlay.hidden = true;
}

function showResultBanner(sub, main, tone, sub2 = '', opts = {}) {
  const durMs = opts.duration ?? (tone === 'win' ? 1650 : 1450);
  const motion = opts.motion || (tone === 'loss' ? 'drop-tremble' : durMs >= 1900 ? 'kakuhen-zoom' : pickMotionFrom(['pass-lr', 'pass-rl', 'drop-tremble', 'slow-reveal']));
  ui.resSub.textContent = sub;
  ui.resMain.textContent = main;
  ui.resSub2.textContent = sub2;
  ui.resSub2.hidden = !sub2;
  ui.resultBanner.dataset.tone = tone;
  ui.resultBanner.dataset.motion = motion;
  ui.resultBanner.dataset.long = main.length >= 11 ? '1' : '0';
  ui.resultBanner.style.setProperty('--fx-dur', (durMs / 1000) + 's');
  ui.resultBanner.hidden = false;
  void ui.resultBanner.offsetWidth;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { ui.resultBanner.hidden = true; }, durMs + 60);
}

function showMultSmash(mult, isLoss = false) {
  if (mult <= 1) return;
  ui.multSmash.textContent = isLoss ? t('multSmashLoss', { m: mult }) : t('multSmashWin', { m: mult });
  ui.multSmash.dataset.tone = isLoss ? 'loss' : 'win';
  ui.multSmash.hidden = false;
  clearTimeout(smashTimer);
  smashTimer = setTimeout(() => { ui.multSmash.hidden = true; }, 960);
}

function showMoneyPop(diff, outcome, inDebt = false) {
  const abs = diff < 0n ? -diff : diff;
  const txt = outcome > 0 ? '＋' + fmtYen(abs)
    : outcome < 0 ? '−' + fmtYen(abs) + (inDebt ? t('moneyDebt') : '')
    : '±' + fmtYen(0n);
  ui.moneyPop.textContent = txt;
  ui.moneyPop.dataset.tone = inDebt ? 'debt' : outcome > 0 ? 'win' : outcome < 0 ? 'loss' : 'draw';
  ui.moneyPop.dataset.long = txt.length >= 13 ? '1' : '0';
  ui.moneyPop.hidden = false;
  clearTimeout(moneyTimer);
  moneyTimer = setTimeout(() => { ui.moneyPop.hidden = true; }, 1360);
}

function syncBalanceDisplay(val) {
  ui.balance.textContent = yenSigned(val);
  const isDebt = val < 0n;
  ui.purseWrap?.classList.toggle('is-debt', isDebt);
  if (ui.purseLabel) ui.purseLabel.textContent = isDebt ? t('debt') : t('purse');
}

function animatePurseTo(target) {
  cancelAnimationFrame(countAnimId);
  const from = displayedPurse;
  if (from === target) { syncBalanceDisplay(target); return; }
  const start = performance.now();
  const dur = 520;
  let lastTick = 0;
  const up = target > from;
  function step(now) {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    const diff = Number(target - from);
    displayedPurse = p >= 1 ? target : from + BigInt(Math.round(diff * eased));
    syncBalanceDisplay(displayedPurse);
    if (now - lastTick > 75 && p < 1) {
      sound.ui('tick', { up });
      lastTick = now;
    }
    if (p < 1) countAnimId = requestAnimationFrame(step);
  }
  countAnimId = requestAnimationFrame(step);
}

function syncSound() {
  ui.sound.textContent = sound.muted ? t('soundOff') : t('soundOn');
  ui.sound.setAttribute('aria-label', sound.muted ? '効果音をオンにする' : '効果音をオフにする');
  ui.sound.setAttribute('aria-pressed', String(!sound.muted));
}

function stamp(line, tone = '') {
  ui.stamp.hidden = !line;
  ui.stamp.textContent = line;
  if (tone) ui.stamp.dataset.tone = tone;
  else delete ui.stamp.dataset.tone;
}

function hint(line = '') { ui.hint.textContent = line; ui.hint.hidden = !line; }

function betError() {
  if (!ui.wager.value.trim()) return t('betEmpty');
  return t('betRange', { max: yen(purse) });
}

const stepPairs = [
  { group: ui.steps1, minus: ui.minus, plus: ui.plus },
  { group: ui.steps2, minus: ui.minus2, plus: ui.plus2 }
];

function updateStepButtons(current) {
  const steps = wagerSteps(purse);
  stepPairs.forEach(({ group, minus, plus }, i) => {
    const step = steps[i];
    group.hidden = step === undefined;
    if (group.hidden) return;
    const label = (getLang() === 'ja' && step >= 10_000n) ? yen(step / 10_000n) + t('tenK') : fmtYen(step);
    minus.textContent = '−' + label;
    plus.textContent = '＋' + label;
    minus.setAttribute('aria-label', label + '減らす');
    plus.setAttribute('aria-label', label + '増やす');
    minus.disabled = current === 100n;
    plus.disabled = current === purse;
  });
}

function syncVisualThemes(currentWager) {
  const tier = state === 'end' ? 'low' : rateTierFor(currentWager ?? wager, purse);
  ui.play.dataset.rate = tier;
  ui.ratePill.textContent = rateLabel(tier);
  ui.ratePill.hidden = state === 'end';
  ui.resultShare.hidden = ui.resultRanking.hidden = state !== 'end';
  const zone = streak >= 10 ? 'legend' : streak >= 8 ? 'god' : streak >= 5 ? 'dragon' : streak >= 3 ? 'hot' : 'none';
  ui.play.dataset.zone = zone;
  return tier;
}

function render() {
  syncBalanceDisplay(displayedPurse);
  ui.round.textContent = state === 'end' ? t('roundEnd') : t('roundFmt', { n: round });
  ui.bets.inert = state !== 'bet';
  ui.bets.setAttribute('aria-hidden', String(ui.bets.inert));
  ui.ending.hidden = state !== 'end';
  ui.play.dataset.screen = state === 'end' ? 'score' : 'match';
  ui.arena.hidden = state === 'end';
  ui.scores.hidden = state === 'end';
  ui.streak.hidden = streak < 2 || state === 'end';
  ui.streak.textContent = t('streakTag', { n: streak });
  ui.loseTag.hidden = loseStreak < 2 || state === 'end';
  ui.loseTag.textContent = t('loseTag', { n: loseStreak });

  const settingWager = state === 'bet';
  ui.wager.hidden = !settingWager;
  ui.locked.hidden = settingWager;
  if (!settingWager) ui.locked.textContent = yen(wager);
  ui.stakeTitle.textContent = state === 'end' ? t('lastStake') : t('stake');
  ui.finish.hidden = !(state === 'result' && purse > 0n);

  let label = t('rollBtnPlain'), disabled = false;
  let validWager = wager;
  if (state === 'bet') {
    const current = readWager(ui.wager.value, purse);
    disabled = current === null;
    hint(disabled ? betError() : '');
    if (current !== null) {
      wager = current;
      validWager = current;
      label = t('rollBtn', { amt: yen(wager) });
    }
    updateStepButtons(current);
  } else if (state === 'rolling') {
    label = player === 'child' ? t('rollingChild') : t('rollingGrand');
    disabled = true;
  } else if (state === 'transition') {
    label = t('toGrand');
    disabled = true;
  } else if (state === 'closing') {
    label = t('closing');
    disabled = true;
  } else if (state === 'retry') {
    label = t('retryBtn', { n: attempt + 1 });
  } else if (state === 'result') {
    label = purse > 0n ? t('nextBtn') : t('seeResult');
  } else if (state === 'end') {
    label = t('playAgain');
  } else if (state === 'unavailable') {
    label = t('unavailable');
    disabled = true;
  }
  ui.act.textContent = label;
  ui.act.disabled = disabled;
  syncVisualThemes(validWager);
}

function clearAllOverlays() {
  fxEpoch++;
  clearTimeout(bannerTimer); clearTimeout(smashTimer); clearTimeout(moneyTimer); clearTimeout(bankruptcyTimer);
  for (const node of [ui.cutin, ui.multSmash, ui.moneyPop, ui.resultBanner, ui.preBadge, ui.freezeOverlay, ui.pushJudgeBtn, ui.kakuhenBlackout, ui.slowmoOverlay]) {
    if (node) node.hidden = true;
  }
  scene?.setTimeScale?.(1);
}

function prepare() {
  setPressure(null);
  celebration.clear();
  clearAllOverlays();
  cancelAnimationFrame(countAnimId);
  displayedPurse = purse;
  ui.announcement.textContent = '';
  player = 'child';
  attempt = 0;
  childRole = null;
  grandRole = null;
  state = 'bet';
  ui.childScore.textContent = '―';
  ui.grandScore.textContent = '―';
  wager = wager > purse ? purse : wager;
  ui.wager.value = yen(wager);
  const tier = rateTierFor(wager, purse);
  lastRateTier = tier;
  if (round === 1) {
    showDuet(getLang() === 'ja' ? prologueDialogue() : { child: t('homeChat')[3].text, grand: t('homeChat')[2].text });
  } else if (loseStreak >= 2) {
    showDuet(tRoundDialogue({ outcome: -1 }, dialogueForMiss(false)));
  } else {
    showDuet(tRoundDialogue({ outcome: 0 }, dialogueForRate(tier)));
  }
  stamp('');
  hint();
  render();
}

function end() {
  setPressure(null);
  state = 'end';
  hint();
  stamp('');
  celebration.clear();
  clearAllOverlays();
  displayedPurse = purse;

  const summary = summarizeRecord(record);
  const titleObj = selectTitle(purse, summary);
  const inDebt = purse < 0n;
  const debt = inDebt ? -purse : 0n;
  const dTier = debtTierFor(debt);
  renderScore({purse, bankruptcy, summary, titleObj, dTier});
  ui.resultShare.href = shareUrl(ui.endHeading.textContent, t('netMoney') + ' ' + ui.netMoney.textContent);
  syncPlayerNameUI(savedPlayerName ? 'confirm' : 'input');

  showDuet(tEndDialogue(purse, summary, titleObj, endingDialogue(purse, summary, titleObj)));
  render();
  sound.finale(tierFor(inDebt ? 0n : purse).index, { bankrupt: bankruptcy, bust: purse === 0n, debtLevel: dTier.level });
}

function resolveRound() {
  setPressure(null);
  const myEpoch = ++fxEpoch;
  const result = settle(purse, wager, childRole, grandRole);
  recordRound(record, result, { wager, childRole, grandRole, allIn: currentAllIn });
  purse = result.purse;
  lastOutcome = result.outcome;
  streak = advanceStreak(streak, lastOutcome);
  loseStreak = lastOutcome < 0 ? loseStreak + 1 : 0;
  bankruptcy = result.bankrupt;
  state = bankruptcy ? 'closing' : 'result';
  hint();

  const absDiff = result.difference < 0n ? -result.difference : result.difference;
  const multNote = result.multiplier > 1 ? (getLang() === 'ja' ? (absDiff >= 1_000_000n ? `×${result.multiplier}` : `（×${result.multiplier}倍）`) : ` (x${result.multiplier})`) : '';
  if (lastOutcome > 0) {
    stamp(t('stampWin', { amt: yen(absDiff), mult: multNote }), 'win');
  } else if (lastOutcome < 0) {
    stamp(t('stampLoss', { who: absDiff >= 1_000_000n ? t('stampLossLong') : t('stampLossNorm'), amt: yen(absDiff), mult: multNote, debt: result.inDebt ? t('stampDebtTag') : '' }), 'loss');
  } else {
    stamp(t('stampDraw'), 'draw');
  }

  ui.announcement.textContent = ui.stamp.textContent + '。' + (result.inDebt ? '借金' + yen(result.debt) + '円。' : '手持ちは' + yen(purse) + '円。') + (streak >= 2 ? streak + '連勝。' : '');

  const rateTier = rateTierFor(wager, purse > 0n ? purse : 1n);
  const _roundCtx = { outcome: lastOutcome, streak, loseStreak, rateTier, allIn: currentAllIn, grandRole, childRole, bankrupt: bankruptcy, purse };
  showDuet(tRoundDialogue(_roundCtx, dialogueForRound(_roundCtx)));

  const fireOutcomePresentation = () => {
    if (myEpoch !== fxEpoch) return;
    if (result.inDebt) {
      const dTier = result.debtTier;
      const dPat = pickFxPattern('debt_crash', fxCustomMode);
      showResultBanner(
        dTier.level >= 5 ? t('bannerDebtHell') : t('bannerDebt'),
        t('bannerDebtMain', { amt: yen(result.debt) }),
        'debt',
        `${tDebtLabel(dTier.key)} (×${result.multiplier})`,
        { duration: dTier.level >= 5 ? 2150 : 1750, motion: dPat?.motion || (dTier.level >= 5 ? 'kakuhen-zoom' : 'drop-tremble') }
      );
      showMoneyPop(result.difference, lastOutcome, true);
      animatePurseTo(purse);
      sound.effect('debt', dTier.level);
      celebration.playDebtCrash(dTier.level);
    } else {
      if (lastOutcome > 0) showResultBanner(result.multiplier > 1 ? t('bannerWinMult', { m: result.multiplier }) : t('bannerWin'), '＋' + fmtYen(absDiff), 'win');
      else if (lastOutcome < 0) showResultBanner(result.multiplier > 1 ? t('bannerLossMult', { m: result.multiplier }) : t('bannerLoss'), '−' + fmtYen(absDiff), 'loss');
      else showResultBanner(t('bannerDrawSub'), t('bannerDrawMain'), 'draw');
      showMoneyPop(result.difference, lastOutcome, false);
      animatePurseTo(purse);
      sound.effect('round', lastOutcome, { multiplier: result.multiplier, streak, rateTier });
      celebration.playRound(lastOutcome, { streak, multiplier: result.multiplier, rateTier });
    }
    if (bankruptcy) {
      clearTimeout(bankruptcyTimer);
      bankruptcyTimer = setTimeout(() => { if (myEpoch === fxEpoch) end(); }, 1800);
    }
  };

  render();
  if (lastOutcome > 0 && result.multiplier >= 3) {
    void playMultUpgrade(result.multiplier, myEpoch).then(fireOutcomePresentation);
  } else {
    if (result.multiplier > 1 && lastOutcome !== 0) showMultSmash(result.multiplier, lastOutcome < 0);
    fireOutcomePresentation();
  }
}

async function showHand(hand, faces, child, opts = {}) {
  const indices = litDice(faces, hand);
  const mult = roleMultiplier(hand);

  // Sudden Pachinko Kakuhen Blackout for Pinzoro (5x) or forced preview!
  if ((hand.value === 30 && !opts.skipBlackout) || opts.blackout) {
    await playKakuhenBlackout();
  }

  ui.cutOwner.textContent = child ? t('cutOwnerChild') : t('cutOwnerGrand');
  ui.cutRole.textContent = tRoleName(hand);
  ui.cutMult.hidden = mult <= 1;
  ui.cutMult.textContent = hand.value < 0 ? t('multLoss', { m: mult }) : t('multWin', { m: mult });

  let sfx = 'BAM!!', rank = 'normal', duration = 880, motion = pickMotionFrom(FAST_MOTIONS);
  if (hand.value === 30) {
    sfx = 'SUPER JACKPOT!!'; rank = 'pinzoro'; duration = 2350; motion = 'kakuhen-zoom';
  } else if (hand.value >= 22) {
    sfx = 'KABOOM!!'; rank = 'high'; duration = 1750; motion = opts.motion || pickMotionFrom(HEAVY_MOTIONS, 'drop-tremble');
  } else if (hand.value === 15) {
    sfx = 'POW!!'; rank = 'high'; duration = 1320; motion = opts.motion || pickMotionFrom(['pass-lr', 'pass-rl', 'shutter-slam']);
  } else if (hand.value < 0) {
    sfx = 'ZAP!! CRASH!!'; rank = 'weak'; duration = 1480; motion = 'drop-tremble';
  } else if (hand.value === 0) {
    sfx = 'DOOM...'; rank = 'miss'; duration = 960; motion = 'drop-tremble';
  } else if (hand.value >= 5) {
    sfx = 'WHAM!!'; rank = 'normal'; duration = 1020; motion = opts.motion || pickMotionFrom(['pass-lr', 'pass-rl']);
  } else {
    sfx = 'SNAP!'; rank = 'normal'; duration = 820; motion = opts.motion || pickMotionFrom(['pass-lr', 'pass-rl']);
  }

  ui.cutSfx.textContent = sfx;
  ui.cutin.dataset.rank = rank;
  ui.cutin.dataset.motion = motion;
  ui.cutin.style.setProperty('--fx-dur', (duration / 1000) + 's');
  ui.cutin.hidden = false;
  void ui.cutin.offsetWidth;
  if (indices.length) scene.highlight(indices, duration);
  celebration.playRole(hand);
  if (hand.value === 0) sound.effect('menashi');
  else sound.effect('role', hand.value);
  await sleep(duration);
  ui.cutin.hidden = true;
}

async function takeTurn() {
  state = 'rolling';
  render();
  hint();
  stamp('');
  const child = player === 'child';
  const score = child ? ui.childScore : ui.grandScore;

  // Grandma Pressure Reach activation
  const nearBankrupt = (purse - initialPurse + wager * 5n) >= grandmaFunds;
  if (!child && childRole && childRole.value >= 15) {
    setPressure('slow', t('presGrand'));
  } else if (currentAllIn) {
    setPressure('slow', t('presAllIn'));
  } else if (nearBankrupt && purse > initialPurse) {
    setPressure('slow', t('presBankrupt'));
  }

  for (;;) {
    // 3rd throw cliffhanger pressure
    if (attempt === 2) {
      setPressure('fast', child ? t('pres3Child') : t('pres3Grand'));
    }
    score.textContent = t('throwNum', { n: attempt + 1 });
    let result;
    let hadPreBlackout = false;
    try {
      result = await scene.roll({
        async onBeforeThrow(predicted) {
          const predRole = predicted?.faces ? (role(predicted.faces) ?? (attempt + 1 === 3 ? noRole : null)) : null;
          const isDramatic = currentAllIn
            || (attempt + 1 === 3)
            || (!child && childRole && childRole.value >= 15)
            || (predRole && (predRole.value >= 15 || predRole.value < 0));
          if (!isDramatic) return;
          const prePat = await playPreReveal(predRole, child, null);
          if (prePat && (prePat.gimmick === 'blackout' || prePat.gimmick === 'freeze_2s')) hadPreBlackout = true;
        },
        onLaunch() {
          sound.effect('throw');
        }
      });
    } catch {
      setPressure(null);
      state = 'unavailable';
      hint('画面を再読み込みすると3,000円からやり直せます。');
      render();
      return;
    }
    const faces = result.faces;
    let found = null;
    if (faces) {
      attempt++;
      found = role(faces) ?? (attempt === 3 ? noRole : null);
    } else {
      record.invalidThrows++;
    }
    const faceLine = faces ? faces.join('・') : t('invalidLabel');
    if (found) {
      setPressure(null);
      score.textContent = faceLine + ' ／ ' + tRoleName(found);
      await showHand(found, faces, child, { skipBlackout: hadPreBlackout });
      if (child) {
        childRole = found;
        state = 'transition';
        render();
        if (found.value >= 6 || found.value >= 15) {
          showDuet(tRoundDialogue({ outcome: 1 }, dialogueForGoodRoll(true)));
        } else if (found.value <= 0) {
          showDuet(tRoundDialogue({ outcome: -1 }, dialogueForMiss(false)));
        } else {
          speech(t('child'), tSpeech('challenge', { role: tRoleName(found) }));
        }
        await sleep(680);
        player = 'grand';
        attempt = 0;
        await takeTurn();
      } else {
        grandRole = found;
        resolveRound();
      }
      return;
    }

    score.textContent = faces ? faceLine + ' ／ ' + t('noRoleYet') : t('invalidRetry');
    stamp(faces ? t('stampNoRole') : t('stampInvalid'));
    if (!faces) {
      sound.effect('invalid');
      celebration.playRole(null, { invalid: true });
      speech(child ? t('child') : t('grandma'), tSpeech(child ? 'invalidChild' : 'invalidGrand'));
    } else {
      sound.effect('miss', attempt);
      if (child && attempt === 2) {
        showDuet(tRoundDialogue({ outcome: -1 }, dialogueForMiss(true)));
      } else {
        speech(child ? t('child') : t('grandma'), tSpeech(child ? 'noRoleChild' : 'noRoleGrand'));
      }
    }

    if (child) {
      state = 'retry';
      render();
      return;
    }
    await sleep(650);
    stamp('');
  }
}

function normalizeWagerDigits() {
  const raw = ui.wager.value;
  const narrow = raw.replace(/[０-９，]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (raw === narrow) return;
  const start = ui.wager.selectionStart, end = ui.wager.selectionEnd;
  ui.wager.value = narrow;
  if (start !== null && start !== undefined) ui.wager.setSelectionRange(start, end);
}

ui.wager.addEventListener('input', event => {
  if (!event?.isComposing) normalizeWagerDigits();
  render();
});
ui.wager.addEventListener('compositionend', () => { normalizeWagerDigits(); render(); });
ui.wager.onfocus = () => {
  const value = readWager(ui.wager.value, purse);
  if (value !== null) ui.wager.value = String(value);
};
ui.wager.onblur = () => {
  const value = readWager(ui.wager.value, purse);
  if (value !== null) ui.wager.value = yen(value);
};

function selectWager(value, soundKind = 'plus') {
  if (state !== 'bet') return;
  ui.wager.value = yen(value);
  ui.wager.classList.remove('wager-pop');
  void ui.wager.offsetWidth;
  ui.wager.classList.add('wager-pop');
  sound.ui(soundKind);
  if (soundKind === 'allin') { celebration.pulseRing('#ff595e', true); showResultBanner(t('bannerAllInSub'), t('bannerAllInMain'), 'loss', t('bannerAllInSub2')); }
  const tier = rateTierFor(value, purse);
  if (tier !== lastRateTier) {
    lastRateTier = tier;
    showDuet(tRoundDialogue({ outcome: 0 }, dialogueForRate(tier)));
  }
  render();
}

for (const [i, pair] of stepPairs.entries()) {
  for (const [button, direction, kind] of [[pair.minus, -1n, 'minus'], [pair.plus, 1n, 'plus']]) {
    bindWagerButton(button, () => {
      const step = wagerSteps(purse)[i];
      if (state !== 'bet' || !step) return;
      const current = readWager(ui.wager.value, purse) ?? wager;
      selectWager(adjustWager(current, purse, direction * step), kind);
    });
  }
}

bindWagerButton(ui.all, () => selectWager(purse, 'allin'));

ui.act.onclick = () => {
  sound.activate();
  if (state === 'bet') {
    const current = readWager(ui.wager.value, purse);
    if (current === null) { sound.ui('error'); render(); return; }
    wager = current;
    currentAllIn = wager >= purse;
    sound.ui('act', { rateTier: rateTierFor(wager, purse) });
    celebration.pulseRing('#ffd43b', currentAllIn);
    void takeTurn();
  } else if (state === 'retry') {
    sound.ui('act', { rateTier: rateTierFor(wager, purse) });
    celebration.pulseRing('#ffd43b', currentAllIn);
    void takeTurn();
  } else if (state === 'result') {
    sound.ui('next');
    if (purse <= 0n) end();
    else { round++; prepare(); }
  } else if (state === 'end') {
    sound.ui('next');
    sound.stop();
    startPlay();
    record = newRecord();
    streak = 0;
    loseStreak = 0;
    lastOutcome = 0;
    bankruptcy = false;
    purse = initialPurse;
    displayedPurse = initialPurse;
    wager = 100n;
    round = 1;
    prepare();
  }
};

ui.finish.onclick = () => {
  if (state === 'result') {
    sound.activate();
    sound.ui('finish');
    end();
  }
};

ui.sound.onclick = () => {
  const muted = sound.toggle();
  syncSound();
  if (!muted && state === 'end') sound.finale(tierFor(purse < 0n ? 0n : purse).index, { bankrupt: bankruptcy, bust: purse === 0n, debtLevel: purse < 0n ? debtTierFor(-purse).level : 0 });
};


for (const ev of ['pointerdown', 'click', 'keydown']) document.addEventListener(ev, () => sound.activate(), { passive: true });
syncSound();

async function commitPlayerName(name = ui.playerNameInput.value) {
  if (state !== 'end' || !playId || sending) return;
  const val = confirmedName || name.normalize('NFKC').trim();
  if (!val || [...val].length > 16 || /[\u0000-\u001f\u007f-\u009f]/u.test(val)) {
    sound.ui('error');
    ui.playerNameInput.focus();
    return;
  }
  const id = playId;
  sending = true;
  confirmedName = val;
  savedPlayerName = val;
  try { localStorage.setItem('otoshidama.playerName', val); } catch {}
  syncPlayerNameUI('stamped');
  ui.registrationStatus.textContent = t('registering');
  ui.registrationStatus.hidden = false;
  ui.playerNameSave.disabled = ui.playerNameKeep.disabled = true;
  const success = await ranking.finish(id, val, record);
  if (playId !== id) return;
  sending = false;
  ui.registrationStatus.textContent = success ? t('registered') : t('pendingResult');
  if (success) confirmedName = '';
  else {
    ui.playerNameKeep.textContent = t('retrySubmit');
    ui.playerNameKeep.disabled = false;
    ui.playerNameActions.hidden = false;
    ui.playerNameEdit.hidden = true;
  }
}
if (ui.playerNameSave) ui.playerNameSave.onclick = () => void commitPlayerName();
if (ui.playerNameInput) {
  ui.playerNameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      commitPlayerName();
    }
  });
}
if (ui.playerNameEdit) {
  ui.playerNameEdit.onclick = () => {
    sound.ui('next');
    syncPlayerNameUI('input');
    ui.playerNameInput?.focus?.();
  };
}
if (ui.playerNameKeep) {
  ui.playerNameKeep.onclick = () => void commitPlayerName(savedPlayerName);
}

el('help').onclick = () => { sound.ui('modalOpen'); ui.guide.showModal(); };
el('close').onclick = el('understood').onclick = () => { sound.ui('modalClose'); ui.guide.close(); };

document.querySelectorAll('[data-demo]').forEach(btn => {
  btn.onclick = () => {
    sound.activate();
    ui.guide.close();
    const kind = btn.dataset.demo;
    if (kind === 'freeze2s') {
      void (async () => {
        await playFreeze2s();
        await showHand({ value: 30, name: 'ピンゾロ' }, [1, 1, 1], true);
      })();
    } else if (kind === 'sakibare') {
      void (async () => {
        sound.effect('sakibare');
        celebration.playKobanHerd();
        await showPreBadge('SAKIBARE!!', 'ポキューン!! 小判群!!', 'red', 950);
        await showHand({ value: 15, name: 'シゴロ' }, [4, 5, 6], true, { motion: 'pass-lr' });
      })();
    } else if (kind === 'push') {
      void (async () => {
        await playPushJudge();
        await showHand({ value: 26, name: '6のゾロ目' }, [6, 6, 6], true, { motion: 'drop-tremble' });
      })();
    } else if (kind === 'upgrade') {
      void playMultUpgrade(5);
    } else if (kind === 'revival') {
      void playDokkunRevival();
    } else if (kind === 'debt') {
      sound.effect('debt', 5);
      celebration.playDebtCrash(5);
      showResultBanner('DEBT HELL!! 破滅級借金!!', '借金 1,500,000円', 'debt', '百万超え破滅借金（×5倍直撃）', { duration: 2100, motion: 'kakuhen-zoom' });
    } else if (kind === 'soundtest') {
      sound.effect('role', 30);
    }
  };
});


const bgmInput = el('bgmFile');
if (bgmInput) {
  bgmInput.onchange = () => {
    const file = bgmInput.files?.[0];
    if (!file) return;
    sound.loadBgmFile(file);
    const st = el('bgmStatus');
    if (st) st.textContent = '再生中：' + file.name + '（0.7倍音量・常時再生）';
  };
}
document.querySelectorAll('[data-custom]').forEach(btn => {
  btn.onclick = () => {
    sound.ui('next');
    fxCustomMode = btn.dataset.custom;
    document.querySelectorAll('[data-custom]').forEach(b => b.classList.toggle('active', b === btn));
  };
});

function applyTranslations() {
  translateScreen();
  syncSound();
  if (ui.gamePage && !ui.gamePage.hidden) render();
}

// Build 15-language selector modal
if (ui.langGrid) {
  for (const item of LANGUAGES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lang-opt';
    btn.dataset.lang = item.code;
    btn.textContent = item.label;
    btn.onclick = () => {
      setLang(item.code);
      sound.ui('next');
      applyTranslations();
      if (state === 'bet' && round === 1) {
        showDuet(getLang() === 'ja' ? prologueDialogue() : { child: t('homeChat')[3].text, grand: t('homeChat')[2].text });
      }
      ui.langDialog?.close?.();
    };
    ui.langGrid.append(btn);
  }
}
if (ui.langBtn) {
  ui.langBtn.onclick = () => {
    sound.activate();
    sound.ui('modalOpen');
    ui.langDialog?.showModal?.();
  };
}
if (ui.langClose) {
  ui.langClose.onclick = () => {
    sound.ui('modalClose');
    ui.langDialog?.close?.();
  };
}
if (ui.startGameBtn) {
  ui.startGameBtn.onclick = () => {
    if (ui.homeScreen.hidden) return;
    sound.activate();
    sound.ui('act', { rateTier: 'high' });
    if (ui.homeScreen) ui.homeScreen.hidden = true;
    if (ui.gamePage) ui.gamePage.hidden = false;
    applyTranslations();
    try {
      scene = createDiceScene(ui.table, { onImpact: sound.impact });
      prepare();
      startPlay();
    } catch {
      state = 'unavailable';
      hint('3Dを表示できません。Safariの新しいタブで開き直してください。');
      render();
      return;
    }
    if (state === 'bet' && round === 1) {
      showDuet(getLang() === 'ja' ? prologueDialogue() : { child: t('homeChat')[3].text, grand: t('homeChat')[2].text });
    }
    render();
  };
}

// PC Keyboard Shortcuts (Space/Enter to roll/advance, M to toggle sound)
document.addEventListener('keydown', e => {
  if (e.isComposing) return;
  const tag = (e.target?.tagName || '').toUpperCase();
  if (['INPUT', 'TEXTAREA', 'A', 'BUTTON'].includes(tag)) return;
  if (ui.guide?.open || ui.langDialog?.open) return;
  if (ui.homeScreen && !ui.homeScreen.hidden) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ui.startGameBtn?.onclick?.(); }
    return;
  }
  if (e.key === 'm' || e.key === 'M') { ui.sound?.onclick?.(); return; }
  if ((e.key === ' ' || e.key === 'Enter') && !ui.act?.disabled) {
    e.preventDefault();
    ui.act?.onclick?.();
  }
});

applyTranslations();
