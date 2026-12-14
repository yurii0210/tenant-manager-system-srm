import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { useI18n } from './i18n/index.jsx';

const Ctx = createContext(null);
const EMPTY = { properties: [], tenants: [], payments: [] };

export function AppProvider({ children }) {
  const { t, setLang } = useI18n();
  const [user, setUser] = useState(undefined); // undefined = still checking, null = logged out
  const [data, setData] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const timer = useRef();

  const toast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastMsg(null), 3200);
  }, []);

  const errorText = useCallback(
    (e) => {
      const key = `err.${e?.code || 'server_error'}`;
      const s = t(key);
      return s === key ? t('err.server_error') : s;
    },
    [t],
  );

  useEffect(() => {
    api
      .get('/auth/me')
      .then(({ user: u }) => {
        setUser(u);
        setLang(u.language);
      })
      .catch(() => setUser(null));
  }, [setLang]);

  const refresh = useCallback(async () => {
    const d = await api.get('/data');
    setData(d);
    setLoaded(true);
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (userId) refresh().catch(() => {});
    else {
      setData(EMPTY);
      setLoaded(false);
    }
  }, [userId, refresh]);

  const login = useCallback(
    (u) => {
      setUser(u);
      setLang(u.language);
    },
    [setLang],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* the cookie is cleared server-side; ignore network errors */
    }
    setDialog(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (patch) => {
    const { user: u } = await api.patch('/auth/me', patch);
    setUser(u);
    return u;
  }, []);

  // Runs an action and shows a translated error toast if it fails.
  const run = useCallback(
    async (fn) => {
      try {
        return await fn();
      } catch (e) {
        if (e.status === 401) {
          setUser(null);
          return undefined;
        }
        toast(errorText(e));
        return undefined;
      }
    },
    [toast, errorText],
  );

  const openDialog = useCallback((type, props = {}) => setDialog({ type, props }), []);
  const closeDialog = useCallback(() => setDialog(null), []);

  const value = {
    user, setUser, login, logout, updateProfile,
    data, loaded, refresh,
    dialog, openDialog, closeDialog,
    toast, errorText, run,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </Ctx.Provider>
  );
}

export const useApp = () => useContext(Ctx);
