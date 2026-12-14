import { useState } from 'react';
import { api } from '../api.js';
import { LANGS, useI18n } from '../i18n/index.jsx';
import { useApp } from '../state.jsx';
import { BrandMark } from '../components/Layout.jsx';

export default function Auth() {
  const { t, lang, setLang } = useI18n();
  const { login, errorText } = useApp();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ email: '', password: '', name: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setF({ ...f, [key]: e.target.value });
  const register = mode === 'register';

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const body = register ? { ...f, language: lang } : { email: f.email, password: f.password };
      const { user } = await api.post(register ? '/auth/register' : '/auth/login', body);
      login(user);
    } catch (ex) {
      setErr(errorText(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap">
      <div className="auth">
        <div className="brand">
          <BrandMark />
          {t('app.name')}
        </div>
        <div className="sub" style={{ textAlign: 'center' }}>
          {t('app.tagline')}
        </div>
        <div className="authcard">
          <h1>{t(register ? 'auth.registerTitle' : 'auth.loginTitle')}</h1>
          <form onSubmit={submit}>
            {register && (
              <label className="field" htmlFor="au-name">
                {t('auth.name')}
                <input id="au-name" value={f.name} onChange={set('name')} autoComplete="name" maxLength={100} />
              </label>
            )}
            <label className="field" htmlFor="au-email">
              {t('auth.email')}
              <input id="au-email" type="email" value={f.email} onChange={set('email')} autoComplete="email" required autoFocus />
            </label>
            <label className="field" htmlFor="au-pass">
              {t('auth.password')}
              <input
                id="au-pass"
                type="password"
                value={f.password}
                onChange={set('password')}
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={register ? 8 : undefined}
                required
              />
              {register && <small>{t('auth.passwordHint')}</small>}
            </label>
            {err && <p className="err">{err}</p>}
            <button type="submit" className="btn primary" disabled={busy}>
              {t(register ? 'auth.submitRegister' : 'auth.submitLogin')}
            </button>
          </form>
          <button
            type="button"
            className="linkbtn"
            onClick={() => {
              setMode(register ? 'login' : 'register');
              setErr('');
            }}
          >
            {t(register ? 'auth.toLogin' : 'auth.toRegister')}
          </button>
        </div>
        <div className="langs" role="group" aria-label={t('common.language')}>
          {LANGS.map(([code, name]) => (
            <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)}>
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
