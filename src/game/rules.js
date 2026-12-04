export const initialPurse = 3_000n;
export const grandmaFunds = 20_000_000n;

export function readWager(raw, purse) {
  if (purse <= 0n) return null;
  const value = String(raw).normalize('NFKC').trim();
  if (value.length > 300 || !/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value)) return null;
  const amount = BigInt(value.replaceAll(',', ''));
  return amount >= 100n && amount <= purse && amount % 100n === 0n ? amount : null;
}

// The one-million tier deliberately offers only its primary increment.
const wagerTiers = [
  [10_000_000n, [100_000n, 1_000_000n]],
  [1_000_000n, [100_000n]],
  [100_000n, [1_000n, 10_000n]],
  [10_000n, [100n, 1_000n]],
  [0n, [100n]]
];

export function wagerSteps(purse) {
  const safePurse = purse > 0n ? purse : 0n;
  return (wagerTiers.find(([threshold]) => safePurse >= threshold) ?? [0n, [100n]])[1];
}

export function adjustWager(raw, purse, change) {
  if (purse <= 0n) return 100n;
  const current = readWager(raw, purse);
  if (current === null) return 100n;
  const next = current + change;
  return next < 100n ? 100n : next > purse ? purse : next;
}

export function rateTierFor(wager, purse) {
  const w = BigInt(wager ?? 0n);
  const p = BigInt(purse ?? 0n);
  if (p > 0n && w >= p) return 'allin';
  if (w >= 1_000_000n) return 'vip';
  if (w >= 10_000n) return 'high';
  if (w >= 1_000n) return 'mid';
  return 'low';
}

export function debtTierFor(debtOrPurse) {
  const v = BigInt(debtOrPurse ?? 0n);
  const debt = v < 0n ? -v : v;
  if (debt <= 0n) return { key: 'none', level: 0, label: '借金なし' };
  if (debt < 1_000n) return { key: 'd1', level: 1, label: '小額借金' };
  if (debt < 10_000n) return { key: 'd2', level: 2, label: '本気借金' };
  if (debt < 100_000n) return { key: 'd3', level: 3, label: '万単位借金' };
  if (debt < 1_000_000n) return { key: 'd4', level: 4, label: '十万単位重借金' };
  if (debt < 10_000_000n) return { key: 'd5', level: 5, label: '百万超え破滅借金' };
  if (debt < 100_000_000n) return { key: 'd6', level: 6, label: '千万級破滅借金' };
  return { key: 'd7', level: 7, label: '億越え伝説借金' };
}

export function role(faces) {
  const [a, b, c] = [...faces].sort((x, y) => x - y);
  if (a === c) return a === 1 ? { value: 30, name: 'ピンゾロ', mult: 5 } : { value: 20 + a, name: a + 'のゾロ目', mult: 3 };
  if (a === 4 && b === 5 && c === 6) return { value: 15, name: 'シゴロ', mult: 2 };
  if (a === 1 && b === 2 && c === 3) return { value: -1, name: 'ヒフミ', mult: 2 };
  if (a === b || b === c) {
    const eye = a === b ? c : a;
    return { value: eye, name: eye + 'の目', mult: 1 };
  }
  return null;
}

export const noRole = { value: 0, name: '目なし', mult: 1 };

export function roleMultiplier(hand) {
  if (!hand) return 1;
  if (hand.value === 30) return 5;
  if (hand.value >= 22) return 3;
  if (hand.value === 15) return 2;
  if (hand.value < 0) return 2;
  return 1;
}

export function settle(purse, wager, child, grandma, mode = 'multiplier') {
  const outcome = Math.sign(child.value - grandma.value);
  let multiplier = 1;
  if (outcome !== 0 && mode === 'multiplier') {
    const winner = outcome > 0 ? child : grandma;
    const loser = outcome > 0 ? grandma : child;
    multiplier = Math.max(roleMultiplier(winner), loser.value < 0 ? 2 : 1);
  }
  const rawDifference = BigInt(outcome) * wager * BigInt(multiplier);
  const nextPurse = purse + rawDifference;
  const inDebt = nextPurse < 0n;
  const debt = inDebt ? -nextPurse : 0n;
  const netPaid = nextPurse - initialPurse;
  return {
    outcome,
    multiplier,
    rawDifference,
    difference: rawDifference,
    purse: nextPurse,
    netPaid,
    clamped: false,
    inDebt,
    debt,
    debtTier: debtTierFor(debt),
    bankrupt: outcome > 0 && netPaid >= grandmaFunds
  };
}

export function newRecord() {
  return {
    wins: 0,
    losses: 0,
    draws: 0,
    winnings: 0n,
    lossAmount: 0n,
    streak: 0,
    maxStreak: 0,
    loseStreak: 0,
    maxLoseStreak: 0,
    bestRole: null,
    maxSingleWin: 0n,
    maxWager: 0n,
    maxPurse: initialPurse,
    minPurse: initialPurse,
    allInCount: 0,
    allInWins: 0,
    hifumiCount: 0,
    menashiCount: 0,
    multiplierWins: 0,
    multiplierLosses: 0,
    pinzoroCount: 0,
    zoromeCount: 0,
    shigoroCount: 0,
    invalidThrows: 0,
    lastOutcome: 0,
    lastMultiplier: 1,
    lastChildRole: null,
    lastGrandRole: null,
    lastAllIn: false,
    lastClamped: false,
    inDebt: false,
    debt: 0n,
    maxDebt: 0n,
    bankrupt: false
  };
}

export function recordRound(record, result, meta = {}) {
  const { outcome, difference, multiplier = 1, purse, bankrupt = false, clamped = false, inDebt = false, debt = 0n } = result;
  const wager = meta.wager ?? 0n;
  const childRole = meta.childRole ?? null;
  const grandRole = meta.grandRole ?? null;
  const allIn = Boolean(meta.allIn);

  if (wager > record.maxWager) record.maxWager = wager;
  if (allIn) record.allInCount++;

  if (outcome > 0) {
    record.wins++;
    record.winnings += difference;
    if (difference > record.maxSingleWin) record.maxSingleWin = difference;
    record.streak++;
    record.loseStreak = 0;
    if (record.streak > record.maxStreak) record.maxStreak = record.streak;
    if (allIn) record.allInWins++;
    if (multiplier >= 2) record.multiplierWins++;
  } else if (outcome < 0) {
    record.losses++;
    record.lossAmount -= difference;
    record.loseStreak++;
    record.streak = 0;
    if (record.loseStreak > record.maxLoseStreak) record.maxLoseStreak = record.loseStreak;
    if (multiplier >= 2) record.multiplierLosses++;
  } else {
    record.draws++;
    record.streak = 0;
  }

  if (childRole) {
    if (!record.bestRole || childRole.value > record.bestRole.value) {
      record.bestRole = { value: childRole.value, name: childRole.name, mult: roleMultiplier(childRole) };
    }
    if (childRole.value < 0) record.hifumiCount++;
    else if (childRole.value === 0) record.menashiCount++;
    else if (childRole.value === 30) record.pinzoroCount++;
    else if (childRole.value >= 22) record.zoromeCount++;
    else if (childRole.value === 15) record.shigoroCount++;
  }

  if (typeof purse === 'bigint') {
    if (purse > record.maxPurse) record.maxPurse = purse;
    if (purse < record.minPurse) record.minPurse = purse;
  }

  record.lastOutcome = outcome;
  record.lastMultiplier = multiplier;
  record.lastChildRole = childRole;
  record.lastGrandRole = grandRole;
  record.lastAllIn = allIn;
  record.lastClamped = clamped;
  record.inDebt = Boolean(inDebt);
  record.debt = typeof debt === 'bigint' ? debt : 0n;
  if (record.debt > record.maxDebt) record.maxDebt = record.debt;
  if (bankrupt) record.bankrupt = true;
}

export function summarizeRecord(record) {
  const rounds = record.wins + record.losses + record.draws;
  const percent = rounds ? (100 * record.wins) / rounds : 0;
  return {
    ...record,
    rounds,
    winRateNum: percent,
    winRate: percent.toLocaleString('ja-JP', { maximumFractionDigits: 1 }) + '%',
    net: record.winnings - record.lossAmount
  };
}
