import { TITLES } from './title-list.js';
export { TITLES };

export function resultThemeFor(purse, bankrupt = false) {
  const p = BigInt(purse ?? 0n);
  if (bankrupt || p >= 20_003_000n) return { key: 'legend', badge: 'LEGEND BREAK', label: '八種目無敗神話・撃破' };
  if (p >= 1_000_000n) return { key: 'million', badge: 'MILLIONAIRE', label: '百万超え伝説' };
  if (p >= 100_000n) return { key: 'high', badge: 'HIGH ROLLER', label: '鉄火場覇者' };
  if (p >= 10_000n) return { key: 'mid', badge: 'SERIOUS WIN', label: '本気勝ち' };
  if (p >= 3_000n) return { key: 'small', badge: 'SAFE EXIT', label: '小勝ち・慎重撤退' };
  if (p > 0n) return { key: 'loss', badge: 'RETREAT', label: '負け越し撤退' };
  if (p === 0n) return { key: 'bust', badge: 'BANKRUPT', label: '完全破産' };
  if (p <= -1_000_000n) return { key: 'debt_hell', badge: 'DEBT HELL', label: '破滅級・百万超え大借金' };
  return { key: 'debt', badge: 'IN DEBT', label: '借金突入' };
}

function categoryFor(purse, bankrupt) {
  const p = BigInt(purse ?? 0n);
  if (bankrupt) return 'C3';
  if (p < 0n) {
    const debt = -p;
    if (debt >= 1_000_000n) return 'D3';
    if (debt >= 10_000n) return 'D2';
    return 'D1';
  }
  if (p === 0n) return 'A1';
  if (p < 1_000n) return 'A2';
  if (p < 3_000n) return 'A3';
  if (p < 10_000n) return 'B1';
  if (p < 100_000n) return 'B2';
  if (p < 500_000n) return 'B3';
  if (p < 1_000_000n) return 'B4';
  if (p < 5_000_000n) return 'C1';
  return 'C2';
}

function scoreCandidate(item, p, s) {
  let score = 10;
  const c = item.cond;
  const debt = p < 0n ? -p : 0n;
  const absP = p < 0n ? -p : p;
  const rounds = s.rounds ?? 0;
  const wins = s.wins ?? 0;
  const losses = s.losses ?? 0;
  const draws = s.draws ?? 0;
  const wr = s.winRateNum ?? 0;
  const maxStreak = s.maxStreak ?? 0;
  const maxLose = s.maxLoseStreak ?? 0;
  const bestVal = s.bestRole?.value ?? -99;
  const maxSingle = BigInt(s.maxSingleWin ?? 0n);
  const maxWager = BigInt(s.maxWager ?? 0n);
  const maxPurse = BigInt(s.maxPurse ?? p);
  const minPurse = BigInt(s.minPurse ?? p);
  const lastGrandVal = s.lastGrandRole?.value ?? 0;
  const lastChildVal = s.lastChildRole?.value ?? 0;
  const lastMult = s.lastMultiplier ?? 1;

  if (debt > 0n) {
    if (c.includes('1億円以上') && debt >= 100_000_000n) score += 75;
    if (c.includes('5,000万円以上') && debt >= 50_000_000n) score += 62;
    if (c.includes('千万単位') && debt >= 10_000_000n) score += 50;
    if (c.includes('500万円以上') && debt >= 5_000_000n) score += 48;
    if (c.includes('80万円以上') && debt >= 800_000n && debt < 1_000_000n) score += 55;
    if (c.includes('50万円以上') && debt >= 500_000n && debt < 1_000_000n) score += 45;
    if (c.includes('十万単位') && debt >= 100_000n && debt < 1_000_000n) score += 38;
    if (c.includes('万単位') && debt >= 10_000n && debt < 100_000n) score += 38;
    if (c.includes('−100円〜−500円') && debt <= 500n) score += 52;
    if (c.includes('−100円〜−900円') && debt < 1_000n) score += 42;
    if (c.includes('−1,000円〜−2,900円') && debt >= 1_000n && debt < 3_000n) score += 42;
    if (c.includes('−3,000円〜−9,900円') && debt >= 3_000n && debt < 10_000n) score += 42;
    if (c.includes('ピンゾロ5倍') && (lastGrandVal === 30 || lastMult === 5)) score += 58;
    if (c.includes('ゾロ目3倍') && ((lastGrandVal >= 22 && lastGrandVal < 30) || lastMult === 3)) score += 52;
    if (c.includes('シゴロ2倍') && lastGrandVal === 15) score += 48;
    if (c.includes('ヒフミ') && (lastChildVal < 0 || (s.hifumiCount ?? 0) >= 1)) score += 50;
    if (c.includes('1戦目オールイン') && rounds === 1 && s.lastAllIn) score += 65;
    if (c.includes('オールイン5倍') && s.lastAllIn && lastMult === 5) score += 68;
    if (c.includes('オールイン') && (s.lastAllIn || (s.allInCount ?? 0) >= 1)) score += 44;
    if (c.includes('0勝') && wins === 0) score += 45;
    if (c.includes('勝率0%') && wins === 0 && rounds >= 1) score += 44;
    if (c.includes('3連敗以上') && maxLose >= 3) score += 40;
    if (c.includes('3連勝以上から') && maxStreak >= 3) score += 44;
    if (c.includes('最高所持金10万以上') && maxPurse >= 100_000n) score += 48;
  } else {
    if (c.includes('ちょうど100円') && p === 100n) score += 60;
    if (c.includes('ちょうど300円') && p === 300n) score += 60;
    if (c.includes('ちょうど400円') && p === 400n) score += 60;
    if (c.includes('500円／') && p === 500n) score += 55;
    if (c.includes('600円／') && p === 600n) score += 55;
    if (c.includes('700円／') && p === 700n) score += 55;
    if (c.includes('800円／') && p === 800n) score += 55;
    if (c.includes('900円／') && p === 900n) score += 55;
    if (c.includes('ちょうど1,000円') && p === 1_000n) score += 60;
    if (c.includes('ちょうど1,500円') || c.includes('ちょうど半額')) { if (p === 1_500n) score += 60; }
    if (c.includes('ちょうど2,000円') && p === 2_000n) score += 60;
    if (c.includes('2,900円ちょうど') && p === 2_900n) score += 60;
    if (c.includes('初期額と同額') && p === 3_000n) score += 60;
    if (c.includes('＋100円即撤退') && p === 3_100n && rounds <= 2) score += 65;
    if (c.includes('ちょうど5,000円') && p === 5_000n) score += 60;
    if (c.includes('ちょうど6,000円') && p === 6_000n) score += 60;
    if (c.includes('あと100円で1万円') && p === 9_900n) score += 65;
    if (c.includes('ちょうど1万円') && p === 10_000n) score += 60;
    if (c.includes('ちょうど10万円') && p === 100_000n) score += 60;
    if (c.includes('ちょうど50万円') && p === 500_000n) score += 60;
    if (c.includes('ちょうど100万円') && p === 1_000_000n) score += 60;
    if (c.includes('1億円以上') && p >= 100_000_000n) score += 70;
    if (c.includes('5,000万円以上') && p >= 50_000_000n) score += 55;

    if (c.includes('0勝') && wins === 0) score += 45;
    if (c.includes('0敗') && losses === 0 && wins >= 1) score += 45;
    if (c.includes('1勝負目') && rounds === 1) score += 50;
    if (c.includes('1勝負1勝') && rounds === 1 && wins === 1) score += 60;
    if (c.includes('最大賭け金100円のみ') && maxWager <= 100n && rounds >= 1) score += 55;
    if (c.includes('最大賭け金200円以下') && maxWager <= 200n && rounds >= 1) score += 35;
    if (c.includes('オールイン') && (s.allInCount ?? 0) >= 1) score += 40;
    if (c.includes('オールイン2勝以上') && (s.allInWins ?? 0) >= 2) score += 45;
    if (c.includes('ヒフミ') && (s.hifumiCount ?? 0) >= 1) score += 42;
    if (c.includes('ピンゾロ') && (s.pinzoroCount ?? 0) >= 1) score += 45;
    if (c.includes('ピンゾロ2回以上') && (s.pinzoroCount ?? 0) >= 2) score += 55;
    if (c.includes('ゾロ目') && (s.zoromeCount ?? 0) >= 1) score += 35;
    if (c.includes('シゴロ') && (s.shigoroCount ?? 0) >= 1) score += 32;
    if (c.includes('目なし') && (s.menashiCount ?? 0) >= 2) score += 38;
    if (c.includes('10連勝以上') && maxStreak >= 10) score += 55;
    else if (c.includes('8連勝以上') && maxStreak >= 8) score += 48;
    else if (c.includes('5連勝以上') && maxStreak >= 5) score += 42;
    else if (c.includes('3連勝以上') && maxStreak >= 3) score += 32;
    if (c.includes('5連敗以上') && maxLose >= 5) score += 45;
    else if (c.includes('3連敗以上') && maxLose >= 3) score += 35;
    if (c.includes('引き分け3回以上') && draws >= 3) score += 38;
    if (c.includes('引き分けのみ') && wins === 0 && losses === 0 && draws >= 1) score += 70;
    if (c.includes('勝率80%以上') && wr >= 80 && rounds >= 3) score += 38;
    if (c.includes('勝率50%以上') && wr >= 50 && rounds >= 2) score += 28;
    if (c.includes('勝率49%以下') && wr < 50 && rounds >= 2) score += 30;
    if (c.includes('20勝負以上') && rounds >= 20) score += 38;
    if (c.includes('10勝負以上') && rounds >= 10) score += 26;
    if (c.includes('一度は増えたのに全損') && maxPurse > 3_000n && p === 0n) score += 48;
    if (c.includes('最高所持金100万円以上') && maxPurse >= 1_000_000n) score += 50;
    if (c.includes('最高所持金10万円以上') && maxPurse >= 100_000n) score += 42;
    if (c.includes('最高所持金1万円以上') && maxPurse >= 10_000n) score += 36;
    if (c.includes('1,000円以下から') && minPurse <= 1_000n && p > 3_000n) score += 46;
    if (c.includes('倍付け勝利なし') && (s.multiplierWins ?? 0) === 0 && wins >= 1) score += 30;
    if (c.includes('倍付け勝利5回以上') && (s.multiplierWins ?? 0) >= 5) score += 40;
    if (c.includes('最高役6の目') && bestVal === 6) score += 34;
    if (c.includes('最大一撃2,000万以上') && maxSingle >= 20_000_000n) score += 50;
    if (c.includes('最大一撃1,000万以上') && maxSingle >= 10_000_000n) score += 44;
    if (c.includes('最大一撃100万以上') && maxSingle >= 1_000_000n) score += 38;
    if (c.includes('最大一撃10万円以上') && maxSingle >= 100_000n) score += 34;
  }

  const hash = Number((absP / 100n) % 97n) + rounds * 7 + wins * 13 + maxStreak * 17 + item.id;
  return score * 100 + (Math.abs(hash) % 19);
}

export function selectTitle(purse, summary = {}) {
  const p = BigInt(purse ?? 0n);
  const cat = categoryFor(p, Boolean(summary.bankrupt));
  const pool = TITLES.filter(t => t.cat === cat);
  let best = pool[0] ?? TITLES[0];
  let bestScore = -1;
  for (const item of pool) {
    const sc = scoreCandidate(item, p, summary);
    if (sc > bestScore) {
      bestScore = sc;
      best = item;
    }
  }
  return best;
}
