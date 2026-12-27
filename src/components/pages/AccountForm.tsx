'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useState } from 'react';

const labels = {
  forgot: 'Send reset link', reset: 'Reset password', verify: 'Verify email',
  change: 'Change password', resend: 'Send verification email',
};

export default function AccountForm({ action }: { action: keyof typeof labels }) {
  const { update } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const password = action === 'reset' || action === 'change';

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (password && fields.get('password') !== fields.get('confirm')) {
      setError('Passwords do not match.');
      return;
    }
    fields.delete('confirm');
    const link = action === 'reset' || action === 'verify';
    if (link) fields.set('token', window.location.hash.slice(1));
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/account', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...Object.fromEntries(fields) }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error);
        return;
      }
      if (link) window.history.replaceState(null, '', window.location.pathname);
      setMessage(result.message);
      if (action === 'verify' || password) await update().catch(() => null);
    } catch {
      setError('Could not confirm the request. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const input = 'border border-border-subtle rounded-lg px-3 py-2 w-full';
  if (message) return (
    <div role="status" className="grid gap-3 text-sm">
      <p>{message}</p>
      {action !== 'resend' && <a href={action === 'verify' ? '/dashboard' : '/login'} className="text-crimson underline">
        {action === 'verify' ? 'Go to dashboard' : 'Go to login'}
      </a>}
    </div>
  );
  return (
    <form onSubmit={submit} className="grid gap-3 text-sm">
      {action === 'forgot' && <label>Email<input type="email" name="email" autoComplete="email" required className={input} /></label>}
      {action === 'change' && <label>Current password<input type="password" name="current" autoComplete="current-password" required className={input} /></label>}
      {password && <>
        <label>New password<input name="password" type="password" autoComplete="new-password" minLength={8} required className={input} /></label>
        <label>Confirm password<input name="confirm" type="password" autoComplete="new-password" required className={input} /></label>
        <p>Use at least 8 characters. Changing your password signs you out on all devices.</p>
      </>}
      {error && <p role="alert" className="text-crimson">{error}</p>}
      <button disabled={busy} className="rounded-lg bg-crimson text-white py-2 px-3 disabled:opacity-60">
        {busy ? 'Please wait…' : labels[action]}
      </button>
      {action === 'reset' && error && <Link href="/account/forgot" className="underline">Request a new link</Link>}
    </form>
  );
}
