import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';

const CARDS = [
  { id: 'free', features: [['plans.fLimit3'], ['plans.fTracking'], ['plans.fNoReminders', true]] },
  { id: 'pro', features: [['plans.fLimit20'], ['plans.fTracking'], ['plans.fReminders']] },
  { id: 'agency', features: [['plans.fUnlimited'], ['plans.fAllPro'], ['plans.fTeam', true], ['plans.fBranding', true]] },
];

export default function Plans() {
  const { t, locale } = useI18n();
  const { user, setUser, data, run, toast } = useApp();
  const [cfg, setCfg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const checkout = params.get('checkout');

  useEffect(() => {
    api.get('/billing/config').then(setCfg).catch(() => {});
  }, []);

  // After paying, the Stripe webhook updates the plan a moment later, so we check a few times.
  useEffect(() => {
    if (checkout !== 'success') return undefined;
    let tries = 0;
    const id = setInterval(async () => {
      tries += 1;
      try {
        const { user: u } = await api.get('/auth/me');
        setUser(u);
        if (u.plan !== 'free' || tries >= 10) clearInterval(id);
      } catch {
        clearInterval(id);
      }
    }, 2000);
    return () => clearInterval(id);
  }, [checkout, setUser]);

  const money = (p) => {
    try {
      return new Intl.NumberFormat(locale, { style: 'currency', currency: p.currency, maximumFractionDigits: 0 }).format(p.amount);
    } catch {
      return `${p.amount} ${p.currency}`;
    }
  };

  const go = (path, body) =>
    run(async () => {
      setBusy(true);
      try {
        const { url } = await api.post(path, body);
        window.location.assign(url);
      } finally {
        setBusy(false);
      }
    });

  const demo = (plan) =>
    run(async () => {
      const { user: u } = await api.post('/billing/demo', { plan });
      setUser(u);
      toast(t('toast.planChanged'));
    });

  function button(id) {
    if (!cfg) return null;
    const name = t(`plans.${id}`);
    if (user.plan === id) {
      return (
        <button type="button" className="btn" disabled>
          {t('plans.current')}
        </button>
      );
    }
    if (user.hasSubscription && cfg.portal) {
      return (
        <button type="button" className="btn" disabled={busy} onClick={() => go('/billing/portal')}>
          {t('plans.manage')}
        </button>
      );
    }
    if (id !== 'free' && cfg.checkout[id]) {
      return (
        <button type="button" className="btn primary" disabled={busy} onClick={() => go('/billing/checkout', { plan: id })}>
          {t('plans.upgradeTo', { plan: name })}
        </button>
      );
    }
    if (cfg.demoBilling) {
      return (
        <button type="button" className={`btn${id === 'free' ? '' : ' primary'}`} onClick={() => demo(id)}>
          {t('plans.switchTo', { plan: name })}
        </button>
      );
    }
    return (
      <button type="button" className="btn" disabled>
        {t('plans.unavailable')}
      </button>
    );
  }

  const over = user.propertyLimit !== null && data.properties.length > user.propertyLimit;

  return (
    <>
      <div className="viewhead">
        <div>
          <h2>{t('plans.title')}</h2>
          <div className="sub">{t('plans.sub')}</div>
        </div>
        {user.hasSubscription && cfg?.portal && (
          <button type="button" className="btn" disabled={busy} onClick={() => go('/billing/portal')}>
            {t('plans.manage')}
          </button>
        )}
      </div>

      {checkout === 'success' && <div className="notice good">{t('plans.checkoutSuccess')}</div>}
      {checkout === 'cancel' && <div className="notice warn">{t('plans.checkoutCancel')}</div>}
      {over && <div className="notice warn">{t('plans.overLimit', { count: data.properties.length, limit: user.propertyLimit })}</div>}

      <div className="plans">
        {CARDS.map((c) => {
          const price = c.id === 'free' ? null : cfg?.prices?.[c.id];
          return (
            <div key={c.id} className={`plan${user.plan === c.id ? ' cur' : ''}`}>
              <h3>{t(`plans.${c.id}`)}</h3>
              <div className="price">
                {c.id === 'free' ? (
                  t('plans.freePrice')
                ) : price ? (
                  <>
                    {money(price)} <small>{t('plans.perMonth')}</small>
                  </>
                ) : (
                  '…'
                )}
              </div>
              <ul>
                {c.features.map(([key, muted]) => (
                  <li key={key} className={muted ? 'mute' : undefined}>
                    {t(key)}
                  </li>
                ))}
              </ul>
              {button(c.id)}
            </div>
          );
        })}
      </div>

      {cfg && (
        <p className="sub" style={{ marginTop: 14 }}>
          {cfg.checkout.pro || cfg.checkout.agency ? t('plans.stripeNote') : cfg.demoBilling ? t('plans.demoNote') : ''}
        </p>
      )}
      {checkout && (
        <button type="button" className="linkbtn" onClick={() => navigate('/plans', { replace: true })}>
          {t('common.close')}
        </button>
      )}
    </>
  );
}
