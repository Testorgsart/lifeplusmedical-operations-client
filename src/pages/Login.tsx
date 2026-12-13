import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth';
import { APP_TITLE } from '../config';

export function Login() {
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(await login(String(f.get('username')), String(f.get('password'))));
    setBusy(false);
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-stone-50 p-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-4 rounded-lg border bg-white p-6">
        <h1 className="text-lg font-semibold">Life Plus · {APP_TITLE}</h1>
        <label className="block text-sm">
          Username
          <input name="username" autoComplete="username" required className="mt-1 w-full rounded border px-3 py-2" />
        </label>
        <label className="block text-sm">
          Password
          <input name="password" type="password" autoComplete="current-password" required className="mt-1 w-full rounded border px-3 py-2" />
        </label>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded bg-brand-600 py-2 text-white disabled:opacity-50">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
