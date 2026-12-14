import { useMemo } from 'react';
import { useI18n } from './i18n/index.jsx';
import { useApp } from './state.jsx';
import { parse } from './utils.js';

// Ukrainian date formats end with " р." (рік); it looks noisy in tables, so it is dropped.
const clean = (s) => s.replace(/\s?р\.$/, '');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Money, dates and month names in the interface language and the landlord's currency.
export function useFmt() {
  const { locale } = useI18n();
  const { user } = useApp();
  const currency = user?.currency || 'EUR';

  return useMemo(() => {
    const nf = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
    return {
      money: (n) => nf.format(n),
      date: (s) => clean(parse(s).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })),
      monthLabel: (m) => cap(clean(parse(`${m}-01`).toLocaleDateString(locale, { month: 'long', year: 'numeric' }))),
      monthName: (m) => parse(`${m}-01`).toLocaleDateString(locale, { month: 'long' }),
    };
  }, [locale, currency]);
}
