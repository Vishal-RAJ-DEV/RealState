'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import LoadingCards from '@/components/property/LoadingCards';
import PropertyCard from '@/components/property/PropertyCard';
import { usePropertyResults } from '@/hooks/usePropertyResults';

export default function FeaturedSection() {
  const { data, error, retry } = usePropertyResults('listingFor=SALE&limit=8');

  return (
    <section id="featured" className="scroll-mt-20 w-full py-12 lg:py-20 bg-cream">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-16">
        <div className="flex items-end justify-between mb-12">
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-charcoal mb-2">
              Featured Properties
            </h2>
            <p className="text-charcoal/75 text-base">
              Latest homes and plots for sale
            </p>
          </div>
          <Link
            href="/search"
            className="hidden sm:flex items-center gap-2 text-sm font-medium text-charcoal hover:text-crimson transition-colors"
          >
            View all
            <ArrowRight size={16} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {error && <div role="alert" className="col-span-full py-6 text-center">
            <p>Could not load properties.</p>
            <button className="mt-3 rounded-lg bg-charcoal text-white px-5 py-3" onClick={retry}>Try again</button>
          </div>}
          {!data && !error && <div className="col-span-full"><LoadingCards /></div>}
          {data?.properties.length === 0 && <p>No properties for sale yet.</p>}
          {data?.properties.map((property, i) => (
            <PropertyCard key={property.id} property={property} index={i} />
          ))}
        </div>

        <div className="sm:hidden mt-8 text-center">
          <Link
            href="/search"
            className="inline-flex items-center gap-2 text-sm font-medium text-charcoal hover:text-crimson transition-colors"
          >
            View all properties
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
