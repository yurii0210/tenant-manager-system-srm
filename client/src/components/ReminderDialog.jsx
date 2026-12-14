import { useEffect, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import { api } from '../api.js';
import { useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';

export default function ReminderDialog({ paymentId, onClose }) {
  const { t } = useI18n();
  const { toast, errorText, openDialog } = useApp();
  const [state, setState] = useState({ loading: true });
  const area = useRef(null);

  useEffect(() => {
    let alive = true;
    api
      .get(`/payments/${paymentId}/reminder`)
      .then((r) => alive && setState({ text: r.text }))
      .catch((e) => {
        if (!alive) return;
        if (e.code === 'plan_required') openDialog('paywall', { reason: 'remind' });
        else setState({ error: errorText(e) });
      });
    return () => {
      alive = false;
    };
  }, [paymentId, openDialog, errorText]);

  function copy() {
    const el = area.current;
    if (!el) return;
    el.focus();
    el.select();
    const manual = () => toast(t('toast.copyManual'));
    try {
      navigator.clipboard.writeText(el.value).then(() => toast(t('toast.copied')), manual);
    } catch {
      manual();
    }
  }

  return (
    <Modal title={t('reminder.title')} onClose={onClose}>
      {state.loading && <p className="sub">{t('common.loading')}</p>}
      {state.error && <p className="err">{state.error}</p>}
      {state.text && (
        <>
          <label className="field" htmlFor="rm-text">
            {t('reminder.label')}
            <textarea id="rm-text" ref={area} readOnly value={state.text} />
            <small>{t('reminder.note')}</small>
          </label>
          <div className="actions">
            <button type="button" className="btn ghost" onClick={onClose}>
              {t('common.close')}
            </button>
            <button type="button" className="btn primary" onClick={copy}>
              {t('common.copy')}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
