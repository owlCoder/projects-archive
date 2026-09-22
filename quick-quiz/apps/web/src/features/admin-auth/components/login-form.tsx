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
    if (!email.trim() || !password) return setError('Unesite imejl i lozinku.');
    setBusy(true);
    setError('');
    try {
      onSuccess(await loginAdmin(email.trim(), password));
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 401 ? 'Imejl ili lozinka nisu ispravni.' : reason instanceof Error ? reason.message : 'Prijava nije uspela.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-brand"><span className="brand-mark"><GraduationCap size={20} /></span><span><strong>Quick Quiz</strong><small>Akademska platforma za testove</small></span></div>
      <Surface className="login-panel" padding="lg" radius="xl">
        <div className="login-heading"><span className="login-icon"><Lock size={18} /></span><div><p className="eyebrow">ADMINISTRACIJA</p><h1>Prijava</h1></div></div>
        <p className="muted">Upravljajte predmetima, bazom pitanja, šablonima i zakazanim testovima na jednom mestu.</p>
        <form onSubmit={submit} className="login-form">
          <div><FieldLabel htmlFor="admin-email">Imejl</FieldLabel><Input id="admin-email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} invalid={Boolean(error)} /></div>
          <div><FieldLabel htmlFor="admin-password">Lozinka</FieldLabel><Input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} invalid={Boolean(error)} /></div>
          {error ? <div role="alert"><FormError message={error} /></div> : null}
          <Button type="submit" loading={busy} fullWidth size="lg">Prijavi se</Button>
        </form>
      </Surface>
      <p className="login-footnote">Samo za asistente · pristup studenata testovima je odvojen.</p>
    </div>
  );
}
