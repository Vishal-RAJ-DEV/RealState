'use client';

import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { signOut, useSession } from 'next-auth/react';
import { usePathname, useRouter } from 'next/navigation';
import { can } from '@/lib/permissions';
import type { Property, User } from '@/types';

interface SavedData {
  userId: string;
  savedIds: string[];
  properties?: Property[];
}

function useListings() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const includeProperties = pathname === '/saved' || pathname === '/dashboard';
  const userId = session?.user?.id;
  const user = session?.user;
  const currentUser: User | null = user ? {
    id: user.id, name: user.name ?? '', email: user.email ?? '',
    phone: user.phone ?? '', avatar: user.image ?? '',
    memberSince: new Date().getFullYear().toString(),
  } : null;
  const [saved, setSaved] = useState<SavedData>();
  const [logoutError, setLogoutError] = useState(false);
  const [failure, setFailure] = useState<{ userId: string; message: string }>();
  const savedError = failure && failure.userId === userId ? failure.message : '';
  const [revision, setRevision] = useState(0);
  const pending = useRef(new Set<string>());
  const refreshSaved = useCallback(() => setRevision(n => n + 1), []);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    const suffix = includeProperties ? '?include=properties' : '';
    fetch('/api/saved-properties' + suffix, { signal: controller.signal, cache: 'no-store' })
      .then(async res => {
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (controller.signal.aborted) return;
        setFailure(undefined);
        setSaved({ userId, ...data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailure({ userId, message: 'Could not load saved properties.' });
      });
    return () => controller.abort();
  }, [userId, includeProperties, revision]);

  const toggleSave = async (id: string) => {
    if (status === 'loading' || pending.current.has(id)) return;
    if (!userId) {
      router.push('/login');
      return;
    }
    pending.current.add(id);
    try {
      const response = await fetch('/api/saved-properties', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyId: id }),
      });
      if (!response.ok) throw new Error();
      refreshSaved();
    } catch {
      setFailure({ userId, message: 'Could not update saved properties. Please try again.' });
    } finally {
      pending.current.delete(id);
    }
  };

  const fetchPropertyById = useCallback(async (id: string, preview = false): Promise<Property | null> => {
    try {
      const res = await fetch(`/api/properties/${encodeURIComponent(id)}${preview ? '?preview=1' : ''}`);
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }, []);

  const createProperty = async (propertyData: unknown): Promise<Property> => {
    const res = await fetch('/api/properties', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(propertyData),
    });
    const data = await res.json();
    if (!res.ok) {
      throw Object.assign(new Error(data.error || 'Failed to create property'), { fieldErrors: data.details });
    }
    return data;
  };

  const updateProperty = async (id: string, data: unknown): Promise<Property> => {
    const res = await fetch(`/api/properties/${encodeURIComponent(id)}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const updated = await res.json();
    if (!res.ok) throw new Error(updated.error || 'Failed to update property');
    if (saved?.savedIds.includes(id)) refreshSaved();
    return updated;
  };

  const deleteProperty = async (id: string) => {
    const res = await fetch(`/api/properties/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete property');
    if (saved?.savedIds.includes(id)) refreshSaved();
  };

  const own = userId && saved?.userId === userId ? saved : undefined;
  return {
    state: { currentUser, canViewAdmin: can(user, "overview:read"), isAuthenticated: !!currentUser, savedProperties: own?.savedIds ?? [] },
    savedLoading: status === 'loading' || (!!userId && !own?.properties && !savedError),
    savedError, refreshSaved, toggleSave, logoutError,
    logout: async () => {
      setLogoutError(false);
      try {
        const result = await signOut({ redirect: false, redirectTo: '/' });
        if (!result?.url) throw new Error();
        window.location.replace('/');
      } catch {
        setLogoutError(true);
      }
    },
    getSavedProperties: () => own?.properties ?? [],
    fetchPropertyById, createProperty, updateProperty, deleteProperty,
  };
}

const AppContext = createContext<ReturnType<typeof useListings> | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const value = useListings();
  return (
    <AppContext.Provider value={value}>
      {children}
      {value.logoutError && (
        <p role="alert" className="fixed bottom-20 left-4 z-[60] bg-charcoal text-white p-3">
          Sign out failed. <button className="underline" onClick={value.logout}>Try again</button>
        </p>
      )}
      {value.savedError && (
        <div role="alert" className="fixed bottom-20 left-4 z-[60] rounded-lg bg-charcoal text-white px-4 py-3">
          {value.savedError}
          <button className="ml-3 underline" onClick={value.refreshSaved}>Reload saves</button>
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
