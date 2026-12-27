'use client';

import { useEffect, useState } from 'react';
import type { Property } from '@/types';

interface Result {
  properties: Property[];
  pagination: { page: number; total: number; totalPages: number };
}

export function usePropertyResults(query: string, delay = 0) {
  const [result, setResult] = useState<{ key: string; data?: Result; error?: string }>();
  const [attempt, setAttempt] = useState(0);
  const key = attempt + ':' + query;

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/properties?' + query, { signal: controller.signal });
        const data = await res.json();
        if (!controller.signal.aborted) {
          setResult(res.ok ? { key, data } : { key, error: data.error || 'Could not load properties.' });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ key, error: 'Could not load properties.' });
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, query, delay]);

  // Never label results from a previous request with the new filters.
  return {
    ...(result?.key === key ? result : {}),
    retry: () => setAttempt(n => n + 1),
  };
}
