'use client';

import { useApp } from '@/store/PropertyContext';
import AccountForm from './AccountForm';
import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { profileSchema } from '@/lib/account';

export default function ProfileEditor() {
  const { data, update } = useSession();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const { logout } = useApp();
  if (!data?.user) return <p role="status">Loading profile…</p>;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const profile = profileSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!profile.success) {
      setMessage(profile.error.issues[0].message);
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile.data),
      });
      if (!res.ok) {
        setMessage((await res.json()).error);
        return;
      }
      setOpen(false);
      const session = await update();
      setMessage(session ? 'Profile saved.' : 'Profile saved. Refresh to see your changes.');
    } catch {
      setMessage('Could not confirm changes. Refresh to check your profile.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid md:grid-cols-[1fr_1.45fr] gap-6 text-sm items-start">
      <aside className="bg-charcoal p-7 rounded-2xl text-cream [overflow-wrap:anywhere]">
        <div className="grid place-items-center rounded-full bg-cream text-charcoal w-16 h-16 text-3xl font-serif mb-6">
          {data.user.name?.trim().charAt(0).toUpperCase() || 'P'}
        </div>
        <h2 className="text-3xl">{data.user.name}</h2>
        <p className="mt-2 text-cream/80">{data.user.email}</p>
        <p className="mt-1 text-cream/80">{data.user.phone || 'No phone added'}</p>
        <button onClick={logout} className="border-t border-white/20 mt-8 pt-5 w-full text-left hover:underline">Sign out</button>
      </aside>
      <section className="bg-white border rounded-2xl p-5 sm:p-8 min-w-0">
        <h2 className="text-2xl mb-3">Contact details</h2>
        <p className="text-charcoal/70 mb-4">Your name and phone number appear on your listings.</p>
        <button className="font-medium text-crimson" disabled={busy} aria-expanded={open}
          onClick={() => { setOpen(!open); setMessage(''); }}>
          {open ? 'Cancel' : 'Edit profile'}
        </button>
        {open && (
          <form onSubmit={submit} className="mt-3 max-w-lg grid gap-3 bg-white rounded-xl">
            <p className="break-all">{data.user.email}</p>
            <label className="grid gap-1">Full name
              <input required name="name" maxLength={100} defaultValue={data.user.name}
                className="min-w-0 w-full border rounded-lg p-2" autoComplete="name" />
            </label>
            <label className="grid gap-1">Phone number
              <input required name="phone" type="tel" defaultValue={data.user.phone}
                className="min-w-0 w-full border rounded-lg p-2" autoComplete="tel" />
            </label>

            <button disabled={busy} className="rounded-lg bg-crimson text-white p-2">
              {busy ? 'Saving…' : 'Save profile'}
            </button>
          </form>
        )}
        {message && <p role="status" className="mt-2">{message}</p>}
        <details className="mt-6 pt-6 border-t">
          <summary className="cursor-pointer text-charcoal font-serif text-2xl">Account security</summary>
          <div className="bg-white rounded-xl pt-4 mt-2 grid gap-4">
            <p className="break-all">{data.user.email} · {data.user.verified ? 'Verified' : 'Unverified'}</p>
            {!data.user.verified && <AccountForm action="resend" />}
            {data.user.hasPassword ? <AccountForm action="change" /> : data.user.verified && (
              data.user.googleSession ? <>
                <p>Add a password and keep Google sign-in. We’ll email you a one-time link valid for 15 minutes.</p>
                <AccountForm action="requestSetup" />
              </> : <p>Sign out and sign in again with Google to enable password setup.</p>
            )}
          </div>
        </details>
      </section>
    </div>
  );
}
