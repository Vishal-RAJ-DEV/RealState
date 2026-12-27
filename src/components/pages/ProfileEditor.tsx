'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { profileSchema } from '@/lib/account';

export default function ProfileEditor() {
  const { data, update } = useSession();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!data?.user) return null;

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
    <div className="mt-3 text-sm">
      <button className="font-medium text-crimson" disabled={busy} aria-expanded={open}
        onClick={() => { setOpen(!open); setMessage(''); }}>
        {open ? 'Cancel' : 'Edit profile'}
      </button>
      {open && (
        <form onSubmit={submit} className="mt-3 max-w-lg grid gap-3 p-4 bg-white rounded-xl">
          <p className="break-all">{data.user.email}</p>
          <label className="grid gap-1">Full name
            <input required name="name" maxLength={100} defaultValue={data.user.name}
              className="border rounded-lg p-2" autoComplete="name" />
          </label>
          <label className="grid gap-1">Phone number
            <input required name="phone" type="tel" defaultValue={data.user.phone}
              className="border rounded-lg p-2" autoComplete="tel" />
          </label>
          <p>Your name and phone number appear on your listings.</p>
          <button disabled={busy} className="rounded-lg bg-crimson text-white p-2">
            {busy ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      )}
      {message && <p role="status" className="mt-2">{message}</p>}
    </div>
  );
}
