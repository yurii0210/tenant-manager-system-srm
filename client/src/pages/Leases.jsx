import { useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';
import { useFmt } from '../format.js';
import { useActions } from '../hooks.js';
import { Empty, Pill } from '../components/ui.jsx';
import { daysBetween, todayISO } from '../utils.js';

function leaseState(x, today, t) {
  const left = daysBetween(today, x.leaseEnd);
  if (left < 0) return <Pill>{t('leases.ended')}</Pill>;
  if (x.leaseStart > today) return <Pill>{t('leases.notStarted')}</Pill>;
  if (left <= 30) return <Pill tone="bad">{t('leases.expires', { count: left })}</Pill>;
  if (left <= 90) return <Pill tone="warn">{t('leases.expires', { count: left })}</Pill>;
  return <Pill tone="good">{t('leases.active')}</Pill>;
}

export default function Leases() {
  const { t } = useI18n();
  const f = useFmt();
  const { data, loaded, openDialog } = useApp();
  const { renew } = useActions();
  const today = todayISO();

  if (!loaded) return <p className="sub">{t('common.loading')}</p>;

  const list = [...data.tenants].sort((a, b) => (a.leaseEnd < b.leaseEnd ? -1 : 1));

  return (
    <>
      <div className="viewhead">
        <div>
          <h2>{t('leases.title')}</h2>
          <div className="sub">{t('leases.sub')}</div>
        </div>
      </div>

      {!list.length ? (
        <Empty title={t('leases.emptyTitle')} text={t('leases.emptyText')}>
          <button type="button" className="btn primary" onClick={() => openDialog(data.properties.length ? 'tenant' : 'property')}>
            {t('tenants.add')}
          </button>
        </Empty>
      ) : (
        <div className="panel" style={{ padding: 0 }}>
          {list.map((x) => {
            const prop = data.properties.find((p) => p.id === x.propertyId);
            const total = Math.max(1, daysBetween(x.leaseStart, x.leaseEnd));
            const pct = Math.round((Math.min(total, Math.max(0, daysBetween(x.leaseStart, today))) / total) * 100);
            return (
              <div className="lease" key={x.id}>
                <div>
                  <b>{x.name}</b>
                  <div className="s">{prop?.name || '—'}</div>
                </div>
                <div className="num">
                  <div>{f.date(x.leaseStart)}</div>
                  <div className="s">{t('leases.until', { date: f.date(x.leaseEnd) })}</div>
                </div>
                <div>
                  <div className="bar">
                    <i style={{ width: `${pct}%` }} />
                  </div>
                  <div style={{ marginTop: 6 }}>{leaseState(x, today, t)}</div>
                </div>
                <div>
                  <button type="button" className="btn sm" onClick={() => renew(x)}>
                    {t('action.renew')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
