import { t, getLang } from '../i18n/index.js';

export const yen = n => BigInt(n).toLocaleString('ja-JP');
export const yenSigned = n => { const v = BigInt(n); return v < 0n ? '−' + yen(-v) : yen(v); };
export const fmtYen = n => getLang() === 'ja' || getLang() === 'zh-CN' || getLang() === 'zh-TW' || getLang() === 'ko' ? yen(n) + t('yen') : '¥' + yen(n);
