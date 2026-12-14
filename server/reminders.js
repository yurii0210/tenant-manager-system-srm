const LOCALES = { en: 'en-GB', uk: 'uk-UA', cs: 'cs-CZ' };

// Ukrainian date formats end with " р." (рік). Inside a sentence we drop it.
const clean = (s) => s.replace(/\s?р\.$/, '');

const TEMPLATES = {
  uk: ({ month, amount, property, due }) =>
    `Доброго дня! Нагадую, що орендний платіж за ${month} (${amount}) за «${property}» мав надійти до ${due}. Будь ласка, підтвердіть оплату або напишіть, коли її очікувати. Дякую!`,
  cs: ({ month, amount, property, due }) =>
    `Dobrý den, připomínám, že nájemné za ${month} (${amount}) za „${property}“ mělo být uhrazeno do ${due}. Prosím o potvrzení platby, případně dejte vědět, kdy ji mohu očekávat. Děkuji!`,
  en: ({ month, amount, property, due }) =>
    `Hello! This is a reminder that the rent for ${month} (${amount}) for "${property}" was due on ${due}. Please confirm the payment or let me know when to expect it. Thank you!`,
};

export function buildReminder({ language, currency, month, amount, dueDate, propertyName }) {
  const lang = TEMPLATES[language] ? language : 'en';
  const locale = LOCALES[lang];
  const [y, m] = month.split('-').map(Number);
  const [dy, dm, dd] = dueDate.split('-').map(Number);
  const parts = {
    month: clean(new Date(y, m - 1, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' })),
    amount: new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(amount),
    property: propertyName,
    due: clean(new Date(dy, dm - 1, dd).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })),
  };
  return { language: lang, text: TEMPLATES[lang](parts) };
}
