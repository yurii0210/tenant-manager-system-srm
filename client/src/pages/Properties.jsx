import { api } from '../api.js';
import { useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';
import { useFmt } from '../format.js';
import { ConfirmButton, Empty, Pill } from '../components/ui.jsx';
import { currentTenant, todayISO } from '../utils.js';

export default function Properties() {
  const { t } = useI18n();
  const f = useFmt();
  const { user, data, loaded, openDialog, run, refresh, toast } = useApp();
  const today = todayISO();
  const limit = user.propertyLimit;
  const atLimit = limit !== null && data.properties.length >= limit;
  const add = () => openDialog(atLimit ? 'paywall' : 'property', atLimit ? { reason: 'limit' } : {});

  if (!loaded) return <p className="sub">{t('common.loading')}</p>;

  function remove(p) {
    if (data.tenants.some((x) => x.propertyId === p.id)) {
      toast(t('err.property_has_tenants'));
      return;
    }
    run(async () => {
      await api.delete(`/properties/${p.id}`);
      await refresh();
      toast(t('toast.deleted'));
    });
  }

  return (
    <>
      <div className="viewhead">
        <div>
          <h2>{t('properties.title')}</h2>
          <div className="sub">
            {t('properties.sub', {
              items: t('count.properties', { count: data.properties.length }),
              plan: t(`plans.${user.plan}`),
              limit: limit === null ? t('properties.unlimited') : t('properties.limitOf', { limit }),
            })}
          </div>
        </div>
        <button type="button" className="btn primary" onClick={add}>
          {t('properties.add')}
        </button>
      </div>

      {!data.properties.length ? (
        <Empty title={t('properties.emptyTitle')} text={t('properties.emptyText')}>
          <button type="button" className="btn primary" onClick={add}>
            {t('properties.add')}
          </button>
        </Empty>
      ) : (
        <div className="grid">
          {data.properties.map((p) => {
            const tenant = currentTenant(p, data.tenants, today);
            return (
              <div className="card" key={p.id}>
                <div className="head">
                  <div>
                    <h3>{p.name}</h3>
                    <div className="meta">{p.address}</div>
                  </div>
                  {tenant ? <Pill tone="good">{t('properties.rented')}</Pill> : <Pill tone="warn">{t('properties.vacant')}</Pill>}
                </div>
                <div className="meta">
                  {t(`type.${p.type}`)} · {t('count.rooms', { count: p.rooms })} · {p.area} m²
                </div>
                <div className="rent">
                  {f.money(p.rent)} <small>{t('properties.perMonth')}</small>
                </div>
                <div className="meta">{tenant ? t('properties.tenantLabel', { name: tenant.name }) : t('properties.noTenant')}</div>
                <div className="acts">
                  <button type="button" className="btn sm" onClick={() => openDialog('property', { id: p.id })}>
                    {t('common.edit')}
                  </button>
                  {!tenant && (
                    <button type="button" className="btn sm" onClick={() => openDialog('tenant', { propertyId: p.id })}>
                      {t('properties.addTenant')}
                    </button>
                  )}
                  <ConfirmButton label={t('common.delete')} confirmLabel={t('confirm.sure')} onConfirm={() => remove(p)} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
