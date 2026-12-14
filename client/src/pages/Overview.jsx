import { api } from '../api.js';
import { useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';
import { useFmt } from '../format.js';
import { useActions } from '../hooks.js';
import { Empty } from '../components/ui.jsx';
import { currentTenant, daysBetween, paymentStatus, sum, todayISO } from '../utils.js';

export default function Overview() {
  const { t } = useI18n();
  const f = useFmt();
  const { data, loaded, openDialog, run, refresh, toast } = useApp();
  const { markPaid, renew } = useActions();
  const today = todayISO();

  if (!loaded) return <p className="sub">{t('common.loading')}</p>;

  if (!data.properties.length && !data.tenants.length) {
    return (
      <Empty title={t('overview.onboardTitle')} text={t('overview.onboardText')}>
        <button type="button" className="btn primary" onClick={() => openDialog('property')}>
          {t('properties.add')}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() =>
            run(async () => {
              await api.post('/sample');
              await refresh();
              toast(t('toast.sampleLoaded'));
            })
          }
        >
          {t('overview.loadSample')}
        </button>
      </Empty>
    );
  }

  const month = today.slice(0, 7);
  const cur = data.payments.filter((p) => p.month === month);
  const expected = sum(cur);
  const got = sum(cur.filter((p) => p.paidDate));
  const pct = expected ? Math.round((got / expected) * 100) : 0;
  const overdue = data.payments.filter((p) => paymentStatus(p, today) === 'overdue').sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  const rented = data.properties.filter((p) => currentTenant(p, data.tenants, today)).length;
  const expiring = data.tenants
    .filter((x) => {
      const d = daysBetween(today, x.leaseEnd);
      return d >= 0 && d <= 90;
    })
    .sort((a, b) => (a.leaseEnd < b.leaseEnd ? -1 : 1));
  const tenantOf = (id) => data.tenants.find((x) => x.id === id);
  const propOf = (id) => data.properties.find((p) => p.id === id);

  return (
    <>
      <div className="stats">
        <div className="stat">
          <div className="k">{t('overview.expected', { month: f.monthName(month) })}</div>
          <div className="v">{f.money(expected)}</div>
          <div className="n">{t('count.payments', { count: cur.length })}</div>
        </div>
        <div className="stat">
          <div className="k">{t('overview.received')}</div>
          <div className="v">{f.money(got)}</div>
          <div className="n">{t('overview.receivedNote', { pct })}</div>
        </div>
        <div className={`stat${overdue.length ? ' bad' : ''}`}>
          <div className="k">{t('overview.debt')}</div>
          <div className="v">{f.money(sum(overdue))}</div>
          <div className="n">{t('count.overdue', { count: overdue.length })}</div>
        </div>
        <div className="stat">
          <div className="k">{t('overview.occupancy')}</div>
          <div className="v">{t('overview.occupancyValue', { rented, total: data.properties.length })}</div>
          <div className="n">{t('overview.occupancyNote')}</div>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <h3>{t('overview.collection')}</h3>
        <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
          <i style={{ width: `${pct}%` }} />
        </div>
        <div className="sub" style={{ marginTop: 6 }}>
          {t('overview.collectionNote', { got: f.money(got), expected: f.money(expected) })}
        </div>
      </div>

      <div className="cols">
        <div className="panel">
          <h3>{t('overview.overdueTitle')}</h3>
          {!overdue.length && <div className="sub">{t('overview.noOverdue')}</div>}
          {overdue.slice(0, 6).map((p) => (
            <div className="item" key={p.id}>
              <div>
                <div className="t">{tenantOf(p.tenantId)?.name || '—'}</div>
                <div className="s">
                  {propOf(p.propertyId)?.name || '—'} · {f.monthLabel(p.month)} · {t('count.days', { count: daysBetween(p.dueDate, today) })}
                </div>
              </div>
              <div className="row-actions">
                <b className="num">{f.money(p.amount)}</b>
                <button type="button" className="btn sm" onClick={() => openDialog('reminder', { paymentId: p.id })}>
                  {t('action.remind')}
                </button>
                <button type="button" className="btn sm primary" onClick={() => markPaid(p.id)}>
                  {t('action.markPaid')}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="panel">
          <h3>{t('overview.expiringTitle')}</h3>
          {!expiring.length && <div className="sub">{t('overview.noExpiring')}</div>}
          {expiring.map((x) => {
            const d = daysBetween(today, x.leaseEnd);
            return (
              <div className="item" key={x.id}>
                <div>
                  <div className="t">{x.name}</div>
                  <div className="s">
                    {propOf(x.propertyId)?.name || '—'} · {t('leases.until', { date: f.date(x.leaseEnd) })}
                  </div>
                </div>
                <div className="row-actions">
                  <span className={`pill ${d <= 30 ? 'bad' : 'warn'}`}>{t('count.days', { count: d })}</span>
                  <button type="button" className="btn sm" onClick={() => renew(x)}>
                    {t('action.renew')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
