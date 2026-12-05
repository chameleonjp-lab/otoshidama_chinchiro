import { ui } from './elements.js';
import { t, getLang } from '../i18n/index.js';

function renderHomeChat() {
  if (!ui.homeChat) return;
  const msgs = t('homeChat') || [];
  ui.homeChat.innerHTML = '';
  for (const item of msgs) {
    const row = document.createElement('div');
    row.className = 'chat-row ' + (item.who === 'child' ? 'is-child' : 'is-grand');
    const av = document.createElement('span');
    av.className = 'chat-avatar';
    av.textContent = item.who === 'child' ? t('child') : t('grandma');
    const bub = document.createElement('p');
    bub.className = 'chat-bubble';
    bub.textContent = item.text;
    row.append(av, bub);
    ui.homeChat.append(row);
  }
}

export function translateScreen() {
  const code = getLang();
  if (typeof document !== 'undefined') {
    document.documentElement.lang = code;
    document.title = t('docTitle');
  }
  if (ui.homeTitleA) ui.homeTitleA.textContent = t('titleA');
  if (ui.homeTitleB) ui.homeTitleB.textContent = t('titleB');
  if (ui.homeTag) ui.homeTag.textContent = t('homeTag');
  if (ui.startGameBtn) ui.startGameBtn.textContent = t('startBtn');
  if (ui.langModalTitle) ui.langModalTitle.textContent = t('langModalTitle');
  renderHomeChat();

  if (ui.gameTitleA) ui.gameTitleA.textContent = t('titleA');
  if (ui.gameTitleB) ui.gameTitleB.textContent = t('titleB');
  if (ui.help) ui.help.textContent = t('helpBtn');
  ui.rulePill.textContent = t('ruleMult');
  if (ui.all) ui.all.textContent = t('allIn');
  if (ui.finish) ui.finish.textContent = t('leaveBtn');
  if (ui.scoreChildLbl) {
    ui.scoreChildLbl.firstChild.textContent = t('child');
  }
  if (ui.scoreYouLbl) ui.scoreYouLbl.textContent = t('you');
  if (ui.scoreGrandLbl) ui.scoreGrandLbl.textContent = t('grandma');
  if (ui.duetChildLbl) ui.duetChildLbl.textContent = t('child');
  if (ui.duetGrandLbl) ui.duetGrandLbl.textContent = t('grandma');
  if (ui.lblWinRate) ui.lblWinRate.textContent = t('winRate');
  if (ui.lblTotalRounds) ui.lblTotalRounds.textContent = t('totalRounds');
  if (ui.lblMaxStreak) ui.lblMaxStreak.textContent = t('maxStreak');
  if (ui.lblBestRole) ui.lblBestRole.textContent = t('bestRole');
  if (ui.lblMaxSingle) ui.lblMaxSingle.textContent = t('maxSingle');
  if (ui.lblWinMoney) ui.lblWinMoney.textContent = t('winMoney');
  if (ui.lblLossMoney) ui.lblLossMoney.textContent = t('lossMoney');
  if (ui.lblNetMoney) ui.lblNetMoney.textContent = t('netMoney');
  ui.endFootTitle.textContent = t('docTitle');
  for (const link of [ui.homeRanking, ui.resultRanking]) {
    link.textContent = t('ranking');
    const destination = new URL(link.href);
    destination.searchParams.set('lang', ({'zh-CN':'zh-Hans','zh-TW':'zh-Hant'})[code] || code);
    link.href = destination.href;
  }
  ui.resultShare.textContent = t('shareResult');
  if (ui.pushSmall) ui.pushSmall.textContent = t('pushSmall');
  if (ui.pushMain) ui.pushMain.textContent = t('pushMain');
  if (ui.playerNameInput) {
    ui.playerNameInput.placeholder = t('namePlaceholder');
    ui.playerNameInput.setAttribute('aria-label', t('namePlaceholder'));
  }
  if (ui.playerNameSave) ui.playerNameSave.textContent = t('nameSave');
  if (ui.playerNameEdit) ui.playerNameEdit.textContent = t('nameEdit');
  if (ui.playerNameKeep) ui.playerNameKeep.textContent = t('nameKeep');

  // Currency unit labels
  document.querySelectorAll('.yen-unit').forEach(node => { node.textContent = t('yen'); });

  // Guide modal
  if (ui.guideTitle) ui.guideTitle.textContent = t('guideTitle');
  if (ui.guideLead) ui.guideLead.textContent = t('guideLead');
  if (ui.guideP1) ui.guideP1.textContent = t('guideP1');
  if (ui.guideP2) ui.guideP2.textContent = t('guideP2');
  if (ui.guideRolesTitle) ui.guideRolesTitle.textContent = t('guideRolesTitle');
  if (ui.arrowStrong) ui.arrowStrong.textContent = t('arrowStrong');
  if (ui.arrowWeak) ui.arrowWeak.textContent = t('arrowWeak');
  if (ui.understood) ui.understood.textContent = t('guideStart');
  if (ui.guideRoleList) {
    const roles = t('guideRoles') || [];
    ui.guideRoleList.innerHTML = '';
    for (const [nm, desc, mult] of roles) {
      const li = document.createElement('li');
      const sp = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = nm;
      const explanation = document.createElement('span');
      explanation.textContent = desc;
      sp.append(b, explanation);
      const st = document.createElement('strong');
      st.textContent = mult;
      li.append(sp, st);
      ui.guideRoleList.append(li);
    }
  }
  if (ui.guideNotes) {
    ui.guideNotes.innerHTML = '';
    for (const key of ['guideNote1', 'guideNote3']) {
      const li = document.createElement('li');
      li.textContent = t(key);
      ui.guideNotes.append(li);
    }
  }

  // Highlight active language button
  if (ui.langGrid) {
    ui.langGrid.querySelectorAll('.lang-opt').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === code);
    });
  }
}
