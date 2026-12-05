import { t } from '../i18n/index.js';
import { shareUrl } from '../game/ranking.js';

export function bindShareButtons(ui, open = window.open.bind(window)) {
  ui.homeShare.addEventListener('click', () => {
    open(shareUrl(t('docTitle')), '_blank', 'noopener,noreferrer');
  });
  ui.resultShare.addEventListener('click', () => {
    const settlement = t('netMoney') + ' ' + ui.netMoney.textContent;
    open(shareUrl(ui.endHeading.textContent, settlement), '_blank', 'noopener,noreferrer');
  });
}
