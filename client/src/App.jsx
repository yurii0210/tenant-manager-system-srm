import { Navigate, Route, Routes } from 'react-router-dom';
import { useI18n } from './i18n/index.jsx';
import { useApp } from './state.jsx';
import Layout from './components/Layout.jsx';
import Auth from './pages/Auth.jsx';
import Overview from './pages/Overview.jsx';
import Properties from './pages/Properties.jsx';
import Tenants from './pages/Tenants.jsx';
import Leases from './pages/Leases.jsx';
import Payments from './pages/Payments.jsx';
import Plans from './pages/Plans.jsx';

export default function App() {
  const { t } = useI18n();
  const { user } = useApp();

  if (user === undefined) return <div className="boot">{t('common.loading')}</div>;
  if (user === null) return <Auth />;

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/properties" element={<Properties />} />
        <Route path="/tenants" element={<Tenants />} />
        <Route path="/leases" element={<Leases />} />
        <Route path="/payments" element={<Payments />} />
        <Route path="/plans" element={<Plans />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
