import { api } from '../api.js';
import { useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';
import { useFmt } from '../format.js';
import { ConfirmButton, Empty, Pill } from '../components/ui.jsx';
import { todayISO } from '../utils.js';

export default function Tenants() {
  const { t } = useI18n();
  const f = useFmt();
  const { data, loaded, openDialog, run, refresh, toast } = useApp();
  const today = todayISO();

  if (!loaded) return <p className="sub">{t('common.loading')}</p>;

  // A tenant needs a property, so with none yet the add button opens the property form first.
  const add = () => openDialog(data.properties.length ? 'tenant' : 'property');

  return (
    <>
      <div className="viewhead">
        <div>
          <h2>{t('tenants.title')}</h2>
          <div className="sub">{t('tenants.sub')}</div>
        </div>
        <button type="button" className="btn primary" onClick={add}>
          {t('tenants.add')}
        </button>
      </div>

      {!data.tenants.length ? (
        <Empty title={t('tenants.emptyTitle')} text={t('tenants.emptyText')}>
          <button type="button" className="btn primary" onClick={add}>
            {t('tenants.add')}
          </button>
        </Empty>
      ) : (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>{t('tenants.colTenant')}</th>
                <th>{t('tenants.colContacts')}</th>
                <th>{t('tenants.colProperty')}</th>
                <th>{t('tenants.colLease')}</th>
                <th className="r">{t('tenants.colDeposit')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.tenants.map((x) => {
                const prop = data.properties.find((p) => p.id === x.propertyId);
                const active = x.leaseEnd >= today;
                return (
                  <tr key={x.id}>
                    <td>
                      <b>{x.name}</b>
                      <div className="s">{active ? <Pill tone="good">{t('tenants.active')}</Pill> : <Pill>{t('tenants.ended')}</Pill>}</div>
                    </td>
                    <td>
                      {x.phone}
                      <div className="s">{x.email}</div>
                    </td>
                    <td>{prop?.name || '—'}</td>
                    <td className="num">
                      {f.date(x.leaseStart)} — {f.date(x.leaseEnd)}
                      <div className="s">{t('tenants.payBefore', { day: x.payDay })}</div>
                    </td>
                    <td className="r num">{f.money(x.deposit)}</td>
                    <td className="r nowrap">
                      <button type="button" className="btn sm" onClick={() => openDialog('tenant', { id: x.id })}>
                        {t('common.edit')}
                      </button>{' '}
                      <ConfirmButton
                        label={t('common.delete')}
                        confirmLabel={t('confirm.deleteWithPayments')}
                        onConfirm={() =>
                          run(async () => {
                            await api.delete(`/tenants/${x.id}`);
                            await refresh();
                            toast(t('toast.deleted'));
                          })
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
