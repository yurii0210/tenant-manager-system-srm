import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from './en.js';
import uk from './uk.js';
import cs from './cs.js';

const DICTS = { en, uk, cs };
const LOCALES = { en: 'en-GB', uk: 'uk-UA', cs: 'cs-CZ' };
export const LANGS = [
  ['uk', 'Українська'],
  ['cs', 'Čeština'],
  ['en', 'English'],
];

function initialLang() {
  try {
    const saved = localStorage.getItem('tm_lang');
    if (saved && DICTS[saved]) return saved;
  } catch {
    /* storage unavailable */
  }
  const guess = (navigator.language || 'en').slice(0, 2);
  return DICTS[guess] ? guess : 'en';
}

// {name} placeholders are replaced from vars. When vars.count is a number, the plural form
// (key_one, key_few, key_many, key_other) is chosen with the language's own plural rules.
export function translate(lang, key, vars) {
  const dict = DICTS[lang] || en;
  let str;
  if (vars && typeof vars.count === 'number') {
    const rule = new Intl.PluralRules(LOCALES[lang]).select(vars.count);
    str = dict[`${key}_${rule}`] ?? dict[`${key}_other`];
  }
  str = str ?? dict[key] ?? en[key] ?? key;
  if (!vars) return str;
  return str.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
}

const I18nCtx = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang);

  const setLang = useCallback((next) => {
    if (!DICTS[next]) return;
    setLangState(next);
    try {
      localStorage.setItem('tm_lang', next);
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(
    () => ({ lang, setLang, locale: LOCALES[lang], t: (key, vars) => translate(lang, key, vars) }),
    [lang, setLang],
  );
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export const useI18n = () => useContext(I18nCtx);
