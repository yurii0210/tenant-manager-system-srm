import { Link, NavLink } from 'react-router-dom';
import Dialogs from './Dialogs.jsx';
import { LANGS, useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';
import { paymentStatus, todayISO } from '../utils.js';

const CURRENCIES = [
  ['EUR', '€ EUR'],
  ['UAH', '₴ UAH'],
  ['CZK', 'Kč CZK'],
  ['USD', '$ USD'],
  ['PLN', 'zł PLN'],
];

export const BrandMark = () => (
  <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 15 16 5l12 10" />
    <path d="M7 13v13h18V13" />
    <circle cx="16" cy="18" r="2.6" />
    <path d="M16 20.6V24" />
  </svg>
);

export default function Layout({ children }) {
  const { t, lang, setLang } = useI18n();
  const { user, data, logout, updateProfile, run } = useApp();
  const today = todayISO();
  const overdue = data.payments.filter((p) => paymentStatus(p, today) === 'overdue').length;
  const limit = user.propertyLimit;

  const tabs = [
    ['/', 'overview', true],
    ['/properties', 'properties'],
    ['/tenants', 'tenants'],
    ['/leases', 'leases'],
    ['/payments', 'payments'],
    ['/plans', 'plans'],
  ];

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">
          <BrandMark />
          {t('app.name')}
        </div>
        <div className="tools">
          <select
            aria-label={t('common.language')}
            value={lang}
            onChange={(e) => {
              setLang(e.target.value);
              run(() => updateProfile({ language: e.target.value }));
            }}
          >
            {LANGS.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
          <select aria-label={t('common.currency')} value={user.currency} onChange={(e) => run(() => updateProfile({ currency: e.target.value }))}>
            {CURRENCIES.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          <Link className="chip" to="/plans">
            {t(`plans.${user.plan}`)} · {data.properties.length}
            {limit ? `/${limit}` : ''}
          </Link>
          <span className="who" title={user.email}>
            {user.email}
          </span>
          <button type="button" className="btn sm" onClick={logout}>
            {t('common.logout')}
          </button>
        </div>
      </header>

      <nav className="tabs" aria-label="Sections">
        {tabs.map(([to, key, end]) => (
          <NavLink key={key} to={to} end={end}>
            {t(`nav.${key}`)}
            {key === 'payments' && overdue > 0 && <span className="badge">{overdue}</span>}
          </NavLink>
        ))}
      </nav>

      <main>{children}</main>
      <Dialogs />
    </div>
  );
}
