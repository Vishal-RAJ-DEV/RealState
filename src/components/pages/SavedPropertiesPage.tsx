'use client';

import { useState } from 'react';
import AccountNav from '@/components/layout/AccountNav';
import Comparison from '@/components/property/Comparison';
import Link from 'next/link';
import { ArrowLeft, Heart } from 'lucide-react';
import PropertyCard from '@/components/property/PropertyCard';
import { useApp } from '@/store/PropertyContext';

export default function SavedPropertiesPage() {
  const { getSavedProperties, savedLoading, savedError } = useApp();
  const saved = getSavedProperties();
  const [selection, setSelection] = useState<string[]>([]);
  const selected = saved.filter(item => selection.includes(item.id));

  return (
    <div className="min-h-screen bg-cream pt-16 pb-28 max-w-[1440px] mx-auto">
      <div className="w-full px-4 sm:px-6 lg:px-10 py-8">
        <AccountNav />
        <div className="flex items-center gap-4 mb-8">
          <Link
            href="/" aria-label="Home"
            className="flex items-center gap-2 text-sm font-medium text-charcoal hover:text-crimson transition-colors"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl text-charcoal">Saved Properties</h1>
            <p className="text-sm text-muted-foreground">
              {saved.length} {saved.length === 1 ? 'property' : 'properties'} saved
            </p>
          </div>
        </div>

        {saved.length > 1 && (
          <div className="mb-5 flex gap-4 text-sm flex-wrap">
            <p>Select up to three properties to compare ({selected.length}/3)</p>
            {selected.length > 0 && <button className="text-crimson underline" onClick={() => setSelection([])}>Clear selection</button>}
          </div>
        )}
        {selected.length > 1 && <Comparison items={selected} />}
        {savedLoading ? <p role="status">Loading saved properties…</p> : savedError && !saved.length ? <p>{savedError}</p> : saved.length === 0 ? (
          <div className="text-center py-20">
            <Heart size={48} className="mx-auto text-charcoal/20 mb-4" />
            <h3 className="font-serif text-xl text-charcoal mb-2">No saved properties</h3>
            <p className="text-muted-foreground mb-6">
              Start exploring and save properties you like
            </p>
            <Link
              href="/search"
              className="bg-crimson text-white px-6 py-2.5 rounded-lg font-medium hover:bg-crimson/90 transition-colors"
            >
              Browse Properties
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {saved.map((property, i) => (
              <div key={property.id} className="min-w-0">
                <PropertyCard property={property} index={i} />
                {saved.length > 1 && (
                  <label className="flex gap-2 py-3 items-center text-sm cursor-pointer">
                    <input type="checkbox" aria-label={`Compare ${property.title}`} className="accent-crimson size-4"
                      checked={selection.includes(property.id)}
                      disabled={selected.length >= 3 && !selection.includes(property.id)}
                      onChange={event => setSelection(event.target.checked
                        ? [...selected.map(item => item.id), property.id]
                        : selection.filter(id => id !== property.id))} />
                    Compare
                  </label>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
