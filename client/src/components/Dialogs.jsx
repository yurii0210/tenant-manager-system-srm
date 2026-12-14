import PropertyForm from './PropertyForm.jsx';
import TenantForm from './TenantForm.jsx';
import ReminderDialog from './ReminderDialog.jsx';
import Paywall from './Paywall.jsx';
import { useApp } from '../state.jsx';

// One place that renders whichever dialog is open, so any page can open any dialog.
export default function Dialogs() {
  const { dialog, closeDialog } = useApp();
  if (!dialog) return null;
  const { type, props } = dialog;
  if (type === 'property') return <PropertyForm {...props} onClose={closeDialog} />;
  if (type === 'tenant') return <TenantForm {...props} onClose={closeDialog} />;
  if (type === 'reminder') return <ReminderDialog {...props} onClose={closeDialog} />;
  if (type === 'paywall') return <Paywall {...props} onClose={closeDialog} />;
  return null;
}
