import { api } from './api.js';
import { useI18n } from './i18n/index.jsx';
import { useApp } from './state.jsx';
import { useFmt } from './format.js';
import { addMonths, iso, parse, todayISO } from './utils.js';

// Actions that several pages share: marking payments and extending leases.
export function useActions() {
  const { t } = useI18n();
  const f = useFmt();
  const { run, refresh, toast } = useApp();

  return {
    markPaid: (id) =>
      run(async () => {
        await api.post(`/payments/${id}/paid`, { paidDate: todayISO() });
        await refresh();
        toast(t('toast.paid'));
      }),
    markUnpaid: (id) =>
      run(async () => {
        await api.post(`/payments/${id}/unpaid`);
        await refresh();
      }),
    renew: (tenant) =>
      run(async () => {
        const end = iso(addMonths(parse(tenant.leaseEnd), 12));
        await api.put(`/tenants/${tenant.id}`, { ...tenant, leaseEnd: end });
        await refresh();
        toast(t('toast.renewed', { date: f.date(end) }));
      }),
  };
}
