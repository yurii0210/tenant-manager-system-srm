// Dates are plain "YYYY-MM-DD" strings in the landlord's local time, so they compare correctly as text.
const pad = (n) => String(n).padStart(2, '0');

export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const todayISO = () => iso(new Date());

export function addMonths(d, n) {
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(d.getDate(), last));
  return r;
}

export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

export const paymentStatus = (p, today = todayISO()) => (p.paidDate ? 'paid' : p.dueDate < today ? 'overdue' : 'pending');

export const currentTenant = (property, tenants, today = todayISO()) =>
  tenants.find((t) => t.propertyId === property.id && t.leaseStart <= today && t.leaseEnd >= today);

export const sum = (list) => list.reduce((s, p) => s + p.amount, 0);
