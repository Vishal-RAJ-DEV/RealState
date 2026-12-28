'use client';

import { statusLabels, formatAmount } from '@/lib/listing-values';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { Heart, MapPin, Bed, Bath, Maximize, Users } from 'lucide-react';
import type { Property } from '@/types';
import { useApp } from '@/store/PropertyContext';

interface PropertyCardProps {
  property: Property;
  index?: number;
  compact?: boolean;
}

export default function PropertyCard({ property, index = 0, compact = false }: PropertyCardProps) {
  const { state, toggleSave } = useApp();
  const isSaved = state.savedProperties.includes(property.id);

  const priceSuffix = property.listingType === 'Rent' ? '/mo' : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.3, delay: (index % 4) * 0.04 }}
      className="group relative min-w-0"
    >
      <Link href={`/property/${property.id}`} className="block">
        <div className={`bg-white rounded-2xl overflow-hidden border border-charcoal/10 hover:shadow-card transition-shadow duration-300 ${compact ? 'sm:flex' : ''}`}>
          <div className={`relative aspect-[4/3] overflow-hidden ${compact ? 'sm:w-64 shrink-0' : ''}`}>
              <Image
                src={property.images[0] || '/images/placeholder.svg'}
                alt={property.title}
                fill
                className="object-cover motion-safe:group-hover:scale-105 transition-transform duration-500"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              />
            <div className="absolute top-3 left-3 flex gap-2">
              <span
                className={`px-3 py-1 text-xs font-semibold rounded ${
                  property.listingType === 'Sale'
                    ? 'bg-crimson text-white'
                    : 'bg-charcoal text-white'
                }`}
              >
                {property.status === 'ACTIVE' ? 'FOR ' + property.listingType.toUpperCase() : statusLabels[property.status]}
              </span>
              <span className="px-3 py-1 text-xs font-medium rounded bg-white/90 text-charcoal">
                {property.type === 'PG_ROOM' ? 'PG' : property.type.charAt(0) + property.type.slice(1).toLowerCase()}
              </span>
            </div>

          </div>

          <div className="p-4 flex-1 min-w-0">
            <div className="flex items-start justify-between mb-2">
              <h3 className="font-serif text-lg font-semibold text-charcoal line-clamp-1 group-hover:text-crimson transition-colors">
                {property.title}
              </h3>
            </div>

            <div className="flex items-center gap-1 text-sm text-muted-foreground mb-3">
              <MapPin size={14} />
              <span className="truncate">{property.location}</span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-4">
              {property.type === 'FLAT' && (
                <>
                  <div className="flex items-center gap-1">
                    <Bed size={14} />
                    <span>{property.beds} Beds</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Bath size={14} />
                    <span>{property.baths} Baths</span>
                  </div>
                </>
              )}
              {property.type === 'PLOT' && (
                <div className="flex items-center gap-1">
                  <Maximize size={14} />
                  <span>{property.sqft.toLocaleString('en-IN', { maximumFractionDigits: 2 })} sqft</span>
                </div>
              )}
              {property.type === 'PG_ROOM' && (
                <>
                  <div className="flex items-center gap-1">
                    <Users size={14} />
                    <span>{property.beds} Beds</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Maximize size={14} />
                    <span>{property.sqft > 0 ? `${property.sqft.toLocaleString('en-IN', { maximumFractionDigits: 2 })} sqft` : 'N/A'}</span>
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap gap-1 items-baseline justify-between pt-3 [overflow-wrap:anywhere] border-t border-border-subtle">
              <span className="text-xl font-bold text-charcoal font-sans">
                {formatAmount(property.price)}{priceSuffix}
              </span>
              {property.sqft > 0 && property.type !== 'PG_ROOM' && (
                <span className="text-sm text-muted-foreground">
                  {formatAmount(property.pricePerSqft)}/sqft
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>
      <button
        aria-label={`Save ${property.title}`}
        aria-pressed={isSaved}
        onClick={() => toggleSave(property.id)}
        className={`absolute top-3 right-3 ${compact ? 'sm:left-[13rem] sm:right-auto' : ''} w-9 h-9 rounded-full bg-white/90 flex items-center justify-center hover:bg-white transition-colors`}
      >
        <Heart
          size={18}
          className={isSaved ? 'fill-crimson text-crimson' : 'text-charcoal'}
        />
      </button>
    </motion.div>
  );
}
