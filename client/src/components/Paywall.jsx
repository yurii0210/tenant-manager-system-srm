import { useNavigate } from 'react-router-dom';
import Modal from './Modal.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';

export default function Paywall({ reason, onClose }) {
  const { t } = useI18n();
  const { user } = useApp();
  const navigate = useNavigate();
  const text = reason === 'limit' ? t('paywall.limit', { limit: user?.propertyLimit ?? '' }) : t('paywall.remind');

  return (
    <Modal title={t('paywall.title')} onClose={onClose}>
      <p style={{ margin: 0, color: 'var(--muted)' }}>{text}</p>
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onClose}>
          {t('common.notNow')}
        </button>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            onClose();
            navigate('/plans');
          }}
        >
          {t('paywall.seePlans')}
        </button>
      </div>
    </Modal>
  );
}
