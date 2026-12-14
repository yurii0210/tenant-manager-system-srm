import { useState } from 'react';
import { api } from '../api.js';
import { useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';
import { useFmt } from '../format.js';
import { useActions } from '../hooks.js';
import { Empty, Pill } from '../components/ui.jsx';
import { daysBetween, paymentStatus, todayISO } from '../utils.js';

const FILTERS = [
  ['all', 'payments.fAll'],
  ['overdue', 'payments.fOverdue'],
  ['pending', 'payments.fPending'],
  ['paid', 'payments.fPaid'],
];

export default function Payments() {
  const { t } = useI18n();
  const f = useFmt();
  const { data, loaded, openDialog, run, refresh, toast } = useApp();
  const { markPaid, markUnpaid } = useActions();
  const [filter, setFilter] = useState('all');
  const today = todayISO();
  const month = today.slice(0, 7);

  if (!loaded) return <p className="sub">{t('common.loading')}</p>;

  const counts = { all: data.payments.length, overdue: 0, pending: 0, paid: 0 };
  data.payments.forEach((p) => {
    counts[paymentStatus(p, today)] += 1;
  });
  const rows = data.payments.filter((p) => filter === 'all' || paymentStatus(p, today) === filter).sort((a, b) => (a.dueDate < b.dueDate ? 1 : -1));

  const generate = () =>
    run(async () => {
      const { created } = await api.post('/payments/generate', { month });
      await refresh();
      toast(created ? t('toast.invoices', { count: created }) : t('toast.noInvoices'));
    });

  return (
    <>
      <div className="viewhead">
        <div>
          <h2>{t('payments.title')}</h2>
          <div className="sub">{t('payments.sub')}</div>
        </div>
        <button type="button" className="btn primary" onClick={generate}>
          {t('payments.generate', { month: f.monthName(month) })}
        </button>
      </div>

      {!data.payments.length ? (
        <Empty title={t('payments.emptyTitle')} text={t('payments.emptyText')} />
      ) : (
        <>
          <div className="filters">
            {FILTERS.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {t(label)} · {counts[key]}
              </button>
            ))}
          </div>
          {!rows.length ? (
            <div className="empty">{t('payments.noRows')}</div>
          ) : (
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>{t('payments.colMonth')}</th>
                    <th>{t('payments.colTenant')}</th>
                    <th>{t('payments.colProperty')}</th>
                    <th className="r">{t('payments.colAmount')}</th>
                    <th>{t('payments.colDue')}</th>
                    <th>{t('payments.colStatus')}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const status = paymentStatus(p, today);
                    const tenant = data.tenants.find((x) => x.id === p.tenantId);
                    const prop = data.properties.find((x) => x.id === p.propertyId);
                    return (
                      <tr key={p.id}>
                        <td>{f.monthLabel(p.month)}</td>
                        <td>{tenant?.name || '—'}</td>
                        <td>{prop?.name || '—'}</td>
                        <td className="r num">
                          <b>{f.money(p.amount)}</b>
                        </td>
                        <td className="num">{f.date(p.dueDate)}</td>
                        <td>
                          {status === 'paid' && (
                            <>
                              <Pill tone="good">{t('payments.paid')}</Pill>
                              <div className="s">{f.date(p.paidDate)}</div>
                            </>
                          )}
                          {status === 'overdue' && (
                            <>
                              <Pill tone="bad">{t('payments.overdue')}</Pill>
                              <div className="s">{t('count.days', { count: daysBetween(p.dueDate, today) })}</div>
                            </>
                          )}
                          {status === 'pending' && <Pill tone="warn">{t('payments.pending')}</Pill>}
                        </td>
                        <td className="r nowrap">
                          {status === 'paid' ? (
                            <button type="button" className="btn sm ghost" onClick={() => markUnpaid(p.id)}>
                              {t('action.undo')}
                            </button>
                          ) : (
                            <>
                              {status === 'overdue' && (
                                <button type="button" className="btn sm" onClick={() => openDialog('reminder', { paymentId: p.id })}>
                                  {t('action.remind')}
                                </button>
                              )}{' '}
                              <button type="button" className="btn sm primary" onClick={() => markPaid(p.id)}>
                                {t('action.markPaid')}
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
