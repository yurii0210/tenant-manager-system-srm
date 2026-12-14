import { useState } from 'react';
import Modal from './Modal.jsx';
import { api } from '../api.js';
import { LANGS, useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';
import { addMonths, currentTenant, iso, parse, todayISO } from '../utils.js';

export default function TenantForm({ id, propertyId, onClose }) {
  const { t, lang } = useI18n();
  const { data, refresh, toast, errorText } = useApp();
  const today = todayISO();
  const existing = id ? data.tenants.find((x) => x.id === id) : null;
  const [f, setF] = useState(() =>
    existing
      ? { ...existing }
      : {
          name: '',
          phone: '',
          email: '',
          propertyId: propertyId || data.properties[0]?.id || '',
          language: lang,
          leaseStart: today,
          leaseEnd: iso(addMonths(parse(today), 12)),
          deposit: 0,
          payDay: 5,
        },
  );
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setF({ ...f, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr('');
    if (f.leaseEnd <= f.leaseStart) return setErr(t('err.dates'));
    setBusy(true);
    try {
      if (id) await api.put(`/tenants/${id}`, f);
      else await api.post('/tenants', f);
      await refresh();
      toast(t('toast.saved'));
      onClose();
    } catch (ex) {
      setErr(errorText(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={t(id ? 'tform.edit' : 'tform.new')} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="field" htmlFor="tf-name">
          {t('tform.name')}
          <input id="tf-name" value={f.name} onChange={set('name')} required autoFocus maxLength={120} />
        </label>
        <div className="row2">
          <label className="field" htmlFor="tf-phone">
            {t('tform.phone')}
            <input id="tf-phone" type="tel" value={f.phone} onChange={set('phone')} maxLength={50} />
          </label>
          <label className="field" htmlFor="tf-email">
            {t('tform.email')}
            <input id="tf-email" type="email" value={f.email} onChange={set('email')} maxLength={200} />
          </label>
        </div>
        <label className="field" htmlFor="tf-prop">
          {t('tform.property')}
          <select id="tf-prop" value={f.propertyId} onChange={set('propertyId')} required>
            {data.properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} {currentTenant(p, data.tenants, today) ? t('tform.rented') : t('tform.vacant')}
              </option>
            ))}
          </select>
        </label>
        <div className="row2">
          <label className="field" htmlFor="tf-start">
            {t('tform.start')}
            <input id="tf-start" type="date" value={f.leaseStart} onChange={set('leaseStart')} required />
          </label>
          <label className="field" htmlFor="tf-end">
            {t('tform.end')}
            <input id="tf-end" type="date" value={f.leaseEnd} onChange={set('leaseEnd')} required />
          </label>
        </div>
        <div className="row2">
          <label className="field" htmlFor="tf-deposit">
            {t('tform.deposit')}
            <input id="tf-deposit" type="number" min="0" step="10" value={f.deposit} onChange={set('deposit')} />
          </label>
          <label className="field" htmlFor="tf-payday">
            {t('tform.payDay')}
            <input id="tf-payday" type="number" min="1" max="28" value={f.payDay} onChange={set('payDay')} required />
          </label>
        </div>
        <label className="field" htmlFor="tf-lang">
          {t('tform.language')}
          <select id="tf-lang" value={f.language} onChange={set('language')}>
            {LANGS.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {err && <p className="err">{err}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn primary" disabled={busy}>
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
