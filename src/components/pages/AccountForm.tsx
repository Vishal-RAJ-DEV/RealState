'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { passwordSchema } from '@/lib/account';

const labels = {
  forgot: 'Send reset link', reset: 'Reset password', verify: 'Verify email',
  change: 'Change password', resend: 'Send verification email',
  requestSetup: 'Set password', setup: 'Save password',
};

export default function AccountForm({ action }: { action: keyof typeof labels }) {
  const { data, status, update } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [visible, setVisible] = useState(false);
  const [missingLink, setMissingLink] = useState(false);
  const password = action === 'reset' || action === 'change' || action === 'setup';
  const requiresLink = action === 'reset' || action === 'verify' || action === 'setup';
  const emailOnly = action === 'requestSetup' || action === 'resend';

  useEffect(() => {
    if (requiresLink) setMissingLink(!/^#[a-f0-9]{64}$/.test(window.location.hash));
  }, [requiresLink]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (password) {
      const parsed = passwordSchema.safeParse(fields.get('password'));
      if (!parsed.success) return setError(parsed.error.issues[0].message);
      if (fields.get('password') !== fields.get('confirm')) return setError('Passwords do not match.');
    }
    fields.delete('confirm');
    if (requiresLink) fields.set('token', window.location.hash.slice(1));
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/account', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...Object.fromEntries(fields) }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(response.status === 401 ? 'Sign in again, then reopen the link from your email.' : result.error);
        return;
      }
      if (requiresLink) window.history.replaceState(null, '', window.location.pathname);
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
      {emailOnly ? (
        <button className="text-left text-crimson underline" onClick={() => setMessage('')}>Send another link</button>
      ) : (
        <a href={action === 'verify' ? '/dashboard' : '/login'} className="text-crimson underline">
          {action === 'verify' ? 'Go to dashboard' : 'Go to login'}
        </a>
      )}
    </div>
  );
  if (missingLink) return (
    <p role="alert">This link is incomplete. Open the full link from your email or{' '}
      <Link className="underline" href={action === 'reset' ? '/account/forgot' : '/dashboard'}>request another link</Link>.
    </p>
  );
  if (action === 'setup') {
    if (status === 'loading') return <p role="status">Checking your account…</p>;
    if (data?.user.hasPassword) return <p>You already have a password. <Link className="underline" href="/dashboard">Go to account security</Link></p>;
    if (!data?.user.googleSession || !data.user.verified) return (
      <p>Sign in with the Google account that requested this link, then reopen the email in the same browser.{' '}
        <a className="underline" href={data ? '/dashboard' : '/login'}>{data ? 'Go to dashboard' : 'Go to login'}</a>
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="grid gap-3 text-sm">
      {action === 'forgot' && <label>Email<input type="email" name="email" autoComplete="email" required className={input} /></label>}
      {action === 'setup' && <p className="break-all">Signed in as <strong>{data?.user.email}</strong></p>}
      {action === 'change' && <label>Current password<input type="password" name="current" autoComplete="current-password" required className={input} /></label>}
      {password && <>
        <label>New password<input name="password" type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={8} required className={input} /></label>
        <label>Confirm password<input name="confirm" type={visible ? 'text' : 'password'} autoComplete="new-password" required className={input} /></label>
        <label className="flex gap-2"><input type="checkbox" checked={visible} onChange={e => setVisible(e.target.checked)} />Show new password</label>
        <p>Use at least 8 characters. Saving signs you out on all devices.</p>
      </>}
      {error && <p role="alert" className="text-crimson">{error}</p>}
      <button disabled={busy} className="rounded-lg bg-crimson text-white py-2 px-3 disabled:opacity-60">
        {busy ? 'Please wait…' : labels[action]}
      </button>
      {action === 'reset' && error && <Link href="/account/forgot" className="underline">Request a new link</Link>}
      {action === 'setup' && error && <Link href="/dashboard" className="underline">Return to dashboard</Link>}
    </form>
  );
}
