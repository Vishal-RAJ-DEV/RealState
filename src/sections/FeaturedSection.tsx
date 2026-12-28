'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import PropertyCard from '@/components/property/PropertyCard';
import { usePropertyResults } from '@/hooks/usePropertyResults';

export default function FeaturedSection() {
  const { data, error, retry } = usePropertyResults('listingFor=SALE&limit=8');

  return (
    <section id="featured" className="scroll-mt-20 w-full py-12 lg:py-20 bg-cream">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="flex items-end justify-between mb-12"
        >
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-charcoal mb-2">
              Featured Properties
            </h2>
            <p className="text-muted-foreground text-base">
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
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {error && <button onClick={retry}>Could not load properties. Try again</button>}
          {!data && !error && <p role="status">Loading properties…</p>}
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
