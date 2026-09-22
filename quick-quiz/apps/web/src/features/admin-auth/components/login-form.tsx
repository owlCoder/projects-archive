import { useState, type FormEvent } from 'react';
import { Button, FieldLabel, FormError, GraduationCap, Input, Lock, Surface } from '@tapizlabs/ui';
import { loginAdmin } from '../api/auth-api.js';
import { ApiError } from '../../../shared/api/client.js';
import type { Admin } from '../../../shared/api/types.js';

export function LoginForm({ onSuccess }: { onSuccess: (admin: Admin) => void }) {
  const [email, setEmail] = useState('assistant@quickquiz.local');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError('');
    try {
      onSuccess(await loginAdmin(email.trim(), password));
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 401 ? 'The email or password is incorrect.' : reason instanceof Error ? reason.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-brand"><span className="brand-mark"><GraduationCap size={20} /></span><span><strong>Quick Quiz</strong><small>Academic examination platform</small></span></div>
      <Surface className="login-panel" padding="lg" radius="xl">
        <div className="login-heading"><span className="login-icon"><Lock size={18} /></span><div><p className="eyebrow">ADMINISTRATION</p><h1>Sign in</h1></div></div>
        <p className="muted">Manage subjects, question banks, exam templates and scheduled sittings from one focused workspace.</p>
        <form onSubmit={submit} className="login-form">
          <div><FieldLabel htmlFor="admin-email">Email</FieldLabel><Input id="admin-email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} invalid={Boolean(error)} /></div>
          <div><FieldLabel htmlFor="admin-password">Password</FieldLabel><Input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} invalid={Boolean(error)} /></div>
          {error ? <div role="alert"><FormError message={error} /></div> : null}
          <Button type="submit" loading={busy} fullWidth size="lg">Sign in</Button>
        </form>
      </Surface>
      <p className="login-footnote">Administrator access only · student exam access stays separate.</p>
    </div>
  );
}
