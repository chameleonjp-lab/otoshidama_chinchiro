import ja from './locales/ja.js';
import en from './locales/en.js';
import es from './locales/es.js';
import pt_BR from './locales/pt-BR.js';
import zh_CN from './locales/zh-CN.js';
import fr from './locales/fr.js';
import de from './locales/de.js';
import ko from './locales/ko.js';
import ru from './locales/ru.js';
import it from './locales/it.js';
import zh_TW from './locales/zh-TW.js';
import id from './locales/id.js';
import tr from './locales/tr.js';
import vi from './locales/vi.js';
import th from './locales/th.js';

export const LANGUAGES = Object.freeze([
  {
    "code": "ja",
    "label": "日本語"
  },
  {
    "code": "en",
    "label": "English"
  },
  {
    "code": "es",
    "label": "Español"
  },
  {
    "code": "pt-BR",
    "label": "Português (Brasil)"
  },
  {
    "code": "zh-CN",
    "label": "简体中文"
  },
  {
    "code": "fr",
    "label": "Français"
  },
  {
    "code": "de",
    "label": "Deutsch"
  },
  {
    "code": "ko",
    "label": "한국어"
  },
  {
    "code": "ru",
    "label": "Русский"
  },
  {
    "code": "it",
    "label": "Italiano"
  },
  {
    "code": "zh-TW",
    "label": "繁體中文"
  },
  {
    "code": "id",
    "label": "Bahasa Indonesia"
  },
  {
    "code": "tr",
    "label": "Türkçe"
  },
  {
    "code": "vi",
    "label": "Tiếng Việt"
  },
  {
    "code": "th",
    "label": "ภาษาไทย"
  }
]);

const locales = Object.freeze({
  'ja': ja,
  'en': en,
  'es': es,
  'pt-BR': pt_BR,
  'zh-CN': zh_CN,
  'fr': fr,
  'de': de,
  'ko': ko,
  'ru': ru,
  'it': it,
  'zh-TW': zh_TW,
  'id': id,
  'tr': tr,
  'vi': vi,
  'th': th
});

function supportedLanguage(value) {
  if (!value) return null;
  const lang = value.toLowerCase();
  if (lang.startsWith('zh')) return /hant|tw|hk|mo/.test(lang) ? 'zh-TW' : 'zh-CN';
  if (lang.split('-')[0] === 'pt') return 'pt-BR';
  return LANGUAGES.find(item => item.code.toLowerCase() === lang.split('-')[0])?.code || null;
}
let currentLang = supportedLanguage(globalThis.navigator?.language) || 'ja';
try {
  const saved = localStorage.getItem('otoshidama.lang');
  if (saved && Object.hasOwn(locales, saved)) currentLang = saved;
} catch {}
if (globalThis.location) {
  const requested = supportedLanguage(new URLSearchParams(location.search).get('lang'));
  if (requested) currentLang = requested;
}

export function getLang() { return currentLang; }

export function setLang(code) {
  if (!Object.hasOwn(locales, code)) return currentLang;
  currentLang = code;
  try { localStorage.setItem('otoshidama.lang', code); } catch {}
  if (typeof document !== 'undefined') {
    document.documentElement.lang = code;
    document.title = locales[code].messages.docTitle || 'Otoshidama Chinchiro';
  }
  return currentLang;
}

export function t(key, vars = null) {
  const pack = locales[currentLang]?.messages || locales.ja.messages;
  let val = pack[key] !== undefined ? pack[key] : locales.ja.messages[key];
  if (typeof val === 'string' && vars) {
    for (const [k, v] of Object.entries(vars)) {
      val = val.replaceAll('{' + k + '}', String(v));
    }
  }
  return val;
}

export function tRoleName(hand) {
  if (!hand) return t('invalidLabel');
  if (currentLang === 'ja') return hand.name;
  const r = (locales[currentLang]?.messages || locales.en.messages).roles;
  if (hand.value === 30) return r.pinzoro;
  if (hand.value >= 22) return r.zorome.replace('{n}', String(hand.value - 20));
  if (hand.value === 15) return r.shigoro;
  if (hand.value < 0) return r.hifumi;
  if (hand.value === 0) return r.menashi;
  return r.eye.replace('{n}', String(hand.value));
}

export function tDebtLabel(tierKey) {
  const map = (locales[currentLang]?.messages || locales.ja.messages).debtTiers;
  return map[tierKey] || map.d1;
}

export function tRoundDialogue(ctx, jaPair) {
  if (currentLang === 'ja') return jaPair;
  const bank = locales[currentLang]?.dialogues || locales.en.dialogues;
  let key = 'draw';
  if (ctx.bankrupt) key = 'bankrupt';
  else if (typeof ctx.purse === 'bigint' && ctx.purse < 0n) key = 'debt';
  else if (ctx.outcome > 0) key = 'win';
  else if (ctx.outcome < 0) key = 'loss';
  const arr = bank[key] || bank.draw;
  const pick = arr[Math.floor(Math.random() * arr.length)];
  return { child: pick[0], grand: pick[1] };
}

export function tEndDialogue(purse, summary, titleObj, jaPair) {
  if (currentLang === 'ja') return jaPair;
  const bank = locales[currentLang]?.dialogues || locales.en.dialogues;
  const p = BigInt(purse ?? 0n);
  const key = summary.bankrupt ? 'bankrupt' : p < 0n ? 'debt' : p >= 3_000n ? 'win' : 'loss';
  const arr = bank[key] || bank.win;
  const pick = arr[0];
  return { child: pick[0], grand: pick[1] };
}

export function tTitleName(titleObj) {
  if (currentLang === 'ja') return titleObj.name;
  const map = locales[currentLang]?.titles || locales.en.titles;
  return map[titleObj.cat] || titleObj.name;
}

export function tSpeech(key, vars = null) {
  const pack = locales[currentLang]?.speech || locales.en.speech;
  let val = pack[key] || locales.en.speech[key] || '';
  if (vars) {
    for (const [k, v] of Object.entries(vars)) val = val.replaceAll('{' + k + '}', String(v));
  }
  return val;
}
