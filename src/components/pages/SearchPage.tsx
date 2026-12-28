'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { SlidersHorizontal, X, Search, Grid3X3, LayoutList } from 'lucide-react';
import PropertyCard from '@/components/property/PropertyCard';
import { usePropertyResults } from '@/hooks/usePropertyResults';
import { changeSearch, searchQuery } from '@/lib/search-url';

const control = 'bg-white border border-border-subtle rounded-lg px-3 py-2 text-sm min-w-0 focus:ring-2 focus:ring-crimson/40';
const action = control + ' aria-pressed:bg-charcoal aria-pressed:text-white aria-pressed:hover:bg-charcoal transition-colors hover:bg-charcoal/5 disabled:opacity-40';
const options = {
  furnished: { UNFURNISHED: 'Unfurnished', SEMI: 'Semi-furnished', FULLY: 'Fully furnished' },
  plotType: { RESIDENTIAL: 'Residential', COMMERCIAL: 'Commercial', AGRICULTURAL: 'Agricultural', INDUSTRIAL: 'Industrial' },
  sharingType: { SINGLE: 'Single', DOUBLE: 'Double', TRIPLE: 'Triple', FOUR: 'Four', FIVE_PLUS: 'Five or more' },
  genderPreference: { ANY: 'No preference', MALE: 'Male', FEMALE: 'Female' },
};

function SearchContent({ cities }: { cities: string[] }) {
  const params = new URLSearchParams(useSearchParams().toString());
  const get = (key: string) => params.get(key) || '';
  const intent = get('type') || 'Buy';
  const kind = intent === 'PG' ? 'PG_ROOM' : get('propertyType');
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const { data, error, retry } = usePropertyResults(searchQuery(params), 250);
  const properties = data?.properties ?? [];
  const pagination = data?.pagination;

  function change(field: string, value: string) {
    const next = changeSearch(new URLSearchParams(window.location.search), field, value);
    const url = next.size ? '/search?' + next : '/search';
    if (field === 'page') {
      window.history.pushState(null, '', url);
      window.scrollTo(0, 0);
    } else {
      window.history.replaceState(null, '', url);
    }
  }
  function resetFilters() {
    window.history.replaceState(null, '', '/search');
    setShowFilters(false);
  }
  const bind = (field: string) => ({
    value: get(field),
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => change(field, event.target.value),
  });
  const choose = (field: keyof typeof options, label: string) => (
    <label className="grid gap-1 min-w-0">{label}
      <select className={control} {...bind(field)}>
        <option value="">All</option>
        {Object.entries(options[field]).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </select>
    </label>
  );
  const count = Array.from(params.keys()).filter(key => !['page', 'sort', 'type'].includes(key)).length;
  return (
    <div className="min-h-screen bg-cream pt-20 lg:pt-24 pb-24">
      <div className="lg:sticky lg:top-20 z-30 bg-cream/95 border-b border-border-subtle px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 py-3">
          <div className={control + ' col-span-2 flex items-center gap-2 basis-full sm:basis-48 grow'}>
            <Search size={16} />
            <input aria-label="Search properties" placeholder="Search..." className="w-full min-w-0 outline-none" {...bind('search')} />
            {get('search') && <button aria-label="Clear search" onClick={() => change('search', '')}><X size={16} /></button>}
          </div>
          <div className="col-span-2 flex rounded-lg overflow-hidden border border-border-subtle">
            {['Buy', 'Rent', 'PG'].map(type => (
              <button key={type} onClick={() => change('type', type)} aria-pressed={intent === type}
                className={'flex-1 sm:flex-none px-4 py-2 text-sm ' + (intent === type ? 'bg-charcoal text-cream' : 'bg-white')}>
                {type}
              </button>
            ))}
          </div>
          <select aria-label="City" className={control} {...bind('city')}>
            <option value="">All Cities</option>
            {Array.from(new Set([...cities, get('city')])).filter(Boolean).map(city => <option key={city}>{city}</option>)}
          </select>
          <select aria-label="Property type" className={control} disabled={intent === 'PG'}
            {...bind('propertyType')} value={kind}>
            <option value="">All Types</option>
            <option value="FLAT">Flat</option>
            {intent === 'Buy' ? <option value="PLOT">Plot</option> : <option value="PG_ROOM">PG Room</option>}
          </select>
          <button className={action + ' flex items-center gap-2'} aria-expanded={showFilters}
            onClick={() => setShowFilters(!showFilters)}>
            <SlidersHorizontal size={16} /> Filters {count > 0 && <span className="text-crimson">{count}</span>}
          </button>
          <div className="hidden sm:flex gap-1 ml-auto">
            <button aria-label="Grid view" aria-pressed={viewMode === 'grid'} className={action} onClick={() => setViewMode('grid')}><Grid3X3 size={16} /></button>
            <button aria-label="List view" aria-pressed={viewMode === 'list'} className={action} onClick={() => setViewMode('list')}><LayoutList size={16} /></button>
          </div>
          <select aria-label="Sort by" className={control} {...bind('sort')} value={get('sort') || 'newest'}>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
          </select>
          {params.size > 0 && <button onClick={resetFilters} className="text-sm text-crimson">Clear all</button>}
        </div>
        {showFilters && (
          <div className="filter-panel grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 pb-4 text-sm">
            <label className="grid gap-1 min-w-0">Locality<input className={control} {...bind('locality')} /></label>
            <label className="grid gap-1 min-w-0">Min price (₹)<input className={control} type="number" min="0" step="0.01" {...bind('minPrice')} /></label>
            <label className="grid gap-1 min-w-0">Max price (₹)<input className={control} type="number" min="0" step="0.01" {...bind('maxPrice')} /></label>
            {(!kind || kind === 'FLAT') && <>
              <label className="grid gap-1 min-w-0">Bedrooms (BHK)<input className={control} type="number" min="1" {...bind('bhk')} /></label>
              {choose('furnished', 'Furnishing')}
            </>}
            {kind === 'PLOT' && choose('plotType', 'Plot type')}
            {kind === 'PG_ROOM' && <>{choose('sharingType', 'Room sharing')}{choose('genderPreference', 'Gender preference')}</>}
          </div>
        )}
      </div>
      <div className="w-full px-4 sm:px-6 lg:px-10 py-8">
        <div className="flex flex-wrap gap-2 items-center justify-between mb-6">
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal">
            {intent === 'Buy' ? 'Properties for Sale' : intent === 'Rent' ? 'Properties for Rent' : 'PG Rooms'}
          </h1>
          <span role="status" className="text-sm text-muted-foreground">
            {pagination ? pagination.total + (pagination.total === 1 ? ' property' : ' properties') + ' found' : error ? '' : 'Searching…'}
          </span>
        </div>
        {error ? (
          <div role="alert" className="text-center py-16">
            <p className="mb-4">{error}</p>
            <button className={action} onClick={retry}>Retry</button>
            <button className={action} onClick={resetFilters}>Reset Filters</button>
          </div>
        ) : !data ? (
          <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white rounded-xl overflow-hidden border border-border-subtle animate-pulse">
                <div className="h-48 bg-charcoal/5" />
                <div className="p-4 space-y-3">
                  <div className="h-4 bg-charcoal/5 rounded w-3/4" />
                  <div className="h-3 bg-charcoal/5 rounded w-1/2" />
                  <div className="h-3 bg-charcoal/5 rounded w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : properties.length === 0 ? (
          <div className="text-center py-20">
            <Search size={48} className="mx-auto text-charcoal/20 mb-4" />
            <h3 className="font-serif text-xl text-charcoal mb-2">No properties found</h3>
            <p className="text-muted-foreground mb-4">Try adjusting your filters to see more results</p>
            <button
              onClick={resetFilters}
              className="bg-crimson text-white px-6 py-2.5 rounded font-medium hover:bg-crimson/90 transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className={`grid gap-6 ${
            viewMode === 'grid'
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
              : 'grid-cols-1 max-w-3xl'
          }`}>
            {properties.map((property, i) => (
              <PropertyCard key={property.id} property={property} index={i} compact={viewMode === 'list'} />
            ))}
          </div>
        )}
        {pagination && (pagination.totalPages > 1 || pagination.page > 1) && (
          <nav aria-label="Search pages" className="flex gap-4 items-center justify-center mt-8 text-sm">
            <button className={action} disabled={pagination.page <= 1}
              onClick={() => change('page', String(Math.min(pagination.page - 1, pagination.totalPages || 1)))}>Previous</button>
            <span>Page {pagination.page} of {pagination.totalPages || 1}</span>
            <button className={action} disabled={pagination.page >= pagination.totalPages}
              onClick={() => change('page', String(pagination.page + 1))}>Next</button>
          </nav>
        )}
      </div>
    </div>
  );
}

export default function SearchPage({ cities }: { cities: string[] }) {
  return (
    <Suspense>
      <SearchContent cities={cities} />
    </Suspense>
  );
}
