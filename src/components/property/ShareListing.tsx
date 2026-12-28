'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';

export default function ShareListing({ id, title }: { id: string; title: string }) {
  const [manual, setManual] = useState('');
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = new URL('/property/' + encodeURIComponent(id), window.location.origin).href;
    setManual('');
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setManual(url);
    }
  }

  return (
    <>
      <button onClick={share} aria-label="Share property" className="w-10 h-10 rounded-full bg-charcoal/5 grid place-items-center">
        <Share2 size={17} />
      </button>
      {copied && <span role="status" className="absolute right-4 top-16 rounded-lg bg-charcoal text-white px-4 py-2 text-sm">Link copied</span>}
      {manual && (
        <div className="absolute top-16 right-4 bg-white shadow-lg rounded-lg p-3 text-sm">
          <input aria-label="Property link" readOnly value={manual} onFocus={event => event.target.select()} />
          <button className="ml-2 text-crimson" onClick={() => setManual('')}>Close</button>
        </div>
      )}
    </>
  );
}
