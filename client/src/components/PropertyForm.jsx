import { useState } from 'react';
import Modal from './Modal.jsx';
import { api } from '../api.js';
import { useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';

const TYPES = ['apartment', 'studio', 'house', 'room', 'commercial'];

export default function PropertyForm({ id, onClose }) {
  const { t } = useI18n();
  const { data, refresh, toast, errorText, openDialog } = useApp();
  const existing = id ? data.properties.find((p) => p.id === id) : null;
  const [f, setF] = useState(() => (existing ? { ...existing } : { name: '', address: '', type: 'apartment', rooms: 1, area: 30, rent: 500 }));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setF({ ...f, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      if (id) await api.put(`/properties/${id}`, f);
      else await api.post('/properties', f);
      await refresh();
      toast(t('toast.saved'));
      onClose();
    } catch (ex) {
      if (ex.code === 'limit_reached') openDialog('paywall', { reason: 'limit' });
      else setErr(errorText(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={t(id ? 'pform.edit' : 'pform.new')} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="field" htmlFor="pf-name">
          {t('pform.name')}
          <input id="pf-name" value={f.name} onChange={set('name')} placeholder={t('pform.namePh')} required autoFocus maxLength={120} />
        </label>
        <label className="field" htmlFor="pf-address">
          {t('pform.address')}
          <input id="pf-address" value={f.address} onChange={set('address')} required maxLength={200} />
        </label>
        <div className="row2">
          <label className="field" htmlFor="pf-type">
            {t('pform.type')}
            <select id="pf-type" value={f.type} onChange={set('type')}>
              {TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(`type.${x}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="field" htmlFor="pf-rooms">
            {t('pform.rooms')}
            <input id="pf-rooms" type="number" min="0" max="99" value={f.rooms} onChange={set('rooms')} />
          </label>
        </div>
        <div className="row2">
          <label className="field" htmlFor="pf-area">
            {t('pform.area')}
            <input id="pf-area" type="number" min="0" value={f.area} onChange={set('area')} />
          </label>
          <label className="field" htmlFor="pf-rent">
            {t('pform.rent')}
            <input id="pf-rent" type="number" min="0" step="10" value={f.rent} onChange={set('rent')} required />
          </label>
        </div>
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
