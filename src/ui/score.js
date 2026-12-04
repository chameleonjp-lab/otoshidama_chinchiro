import { ui } from './elements.js';
import { yen, fmtYen } from './money.js';
import { t, tDebtLabel, tTitleName, tRoleName } from '../i18n/index.js';
import { initialPurse } from '../game/rules.js';
import { resultThemeFor } from '../game/titles.js';

export function renderScore({purse, bankruptcy, summary, titleObj, dTier}) {
  const theme = resultThemeFor(purse, bankruptcy);
  const inDebt = purse < 0n;
  const debt = inDebt ? -purse : 0n;
  ui.ending.dataset.theme = theme.key;
  ui.endRank.textContent = theme.badge;
  ui.endTitleNo.textContent = t('endTitleFmt', { id: String(titleObj.id).padStart(3, '0') });
  ui.endHeading.textContent = tTitleName(titleObj);
  ui.endStory.hidden = !(bankruptcy || dTier.level >= 5);
  if (bankruptcy) {
    ui.endStory.textContent = t('endStoryBankrupt');
  } else if (dTier.level >= 5) {
    ui.endStory.textContent = t('endStoryDebtHell', { tier: tDebtLabel(dTier.key), amt: yen(debt) });
  }
  if (ui.endCaption) ui.endCaption.textContent = inDebt ? t('endCapDebt') : t('endCapPurse');
  ui.endAmount.textContent = inDebt ? '−' + yen(debt) : yen(purse);

  const delta = purse - initialPurse;
  ui.endDelta.textContent = bankruptcy
    ? t('endDeltaBankrupt', { amt: yen(delta) })
    : inDebt
    ? t('endDeltaDebt', { tier: tDebtLabel(dTier.key), amt: yen(-delta) })
    : t('endDeltaNorm', { sign: delta > 0n ? '＋' : delta < 0n ? '−' : '±', amt: yen(delta < 0n ? -delta : delta) });

  ui.totalRounds.textContent = yen(summary.rounds) + t('roundsUnit');
  ui.wdlDetail.textContent = t('wdlFmt', { w: summary.wins, l: summary.losses, d: summary.draws });
  ui.wins.textContent = String(summary.wins);
  ui.losses.textContent = String(summary.losses);
  ui.draws.textContent = String(summary.draws);
  ui.winRate.textContent = summary.winRate;
  ui.maxStreakVal.textContent = summary.maxStreak + t('streakUnit');
  ui.bestRoleVal.textContent = summary.bestRole ? tRoleName(summary.bestRole) : '―';
  ui.maxSingleVal.textContent = summary.maxSingleWin > 0n ? '＋' + fmtYen(summary.maxSingleWin) : fmtYen(0n);

  const total = Math.max(1, summary.rounds);
  ui.winBarWin.style.width = ((summary.wins / total) * 100) + '%';
  ui.winBarDraw.style.width = ((summary.draws / total) * 100) + '%';
  ui.winBarLoss.style.width = ((summary.losses / total) * 100) + '%';

  ui.winMoney.textContent = fmtYen(summary.winnings);
  ui.lossMoney.textContent = fmtYen(summary.lossAmount);
  ui.netMoney.textContent = (summary.net > 0n ? '＋' : summary.net < 0n ? '−' : '±') + fmtYen(summary.net < 0n ? -summary.net : summary.net);
  ui.endDate.textContent = new Date().toLocaleDateString('ja-JP');
  ui.announcement.textContent = inDebt
    ? `勝負終了。称号「${titleObj.name}」。背負った借金は${yen(debt)}円です。`
    : `勝負終了。称号「${titleObj.name}」。持ち帰ったお年玉は${yen(purse)}円です。`;
}
