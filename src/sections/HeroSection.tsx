'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowLeft, ArrowRight, MapPin, Search } from 'lucide-react';

const photos = [
  ['/images/prop_1.jpg', 'Terrace at sunset'],
  ['/images/prop_10.jpg', 'Light-filled apartment'],
  ['/images/prop_6.jpg', 'Woodland retreat'],
];

export default function HeroSection() {
  const router = useRouter();
  const [photo, setPhoto] = useState(0);
  const [intent, setIntent] = useState('Buy');
  const [query, setQuery] = useState('');

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams({ type: intent });
    if (query.trim()) params.set('search', query.trim());
    router.push('/search?' + params);
  }

  return (
    <section aria-label="Find a property" className="relative isolate overflow-hidden bg-charcoal text-white">
      <Image key={photo} src={photos[photo][0]} alt="" fill sizes="100vw" preload={photo === 0} fetchPriority="high"
        className={`hero-photo object-cover object-center -z-20 ${photo ? "scene-change" : ""}`} />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/75 via-black/40 to-black/5" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/60 via-transparent to-black/65" />
      <div className="mx-auto max-w-[1440px] flex flex-col justify-center min-h-[max(620px,86svh)] px-5 sm:px-10 lg:px-16 pt-28 pb-32">
        <p className="flex items-center gap-3 uppercase tracking-[.24em] text-[11px] font-semibold mb-6">
          <span className="w-10 h-px bg-white/80" />Property search
        </p>
        <h1 className="font-serif text-[clamp(3.4rem,7.7vw,7.4rem)] leading-[.98] tracking-[-.045em]">
          Find your<br /><em className="font-normal">perfect home</em>
        </h1>
        <form role="search" onSubmit={submit} className="mt-9 max-w-2xl">
          <div className="flex gap-7 mb-4">
            {['Buy', 'Rent', 'PG'].map(tab => (
              <button key={tab} type="button" aria-pressed={intent === tab} onClick={() => setIntent(tab)}
                className="border-b-2 border-transparent aria-pressed:border-white py-2 px-1 font-semibold text-white/80 aria-pressed:text-white hover:text-white transition-colors">
                {tab}
              </button>
            ))}
          </div>
          <div className="bg-white flex items-center gap-3 rounded-2xl shadow-xl text-charcoal p-2 sm:p-3 focus-within:ring-4 ring-white/40">
            <MapPin size={21} className="ml-2 text-crimson shrink-0" />
            <input aria-label="City, locality or project" type="search" value={query}
              onChange={event => setQuery(event.target.value)} placeholder="City or locality"
              className="min-w-0 flex-1 outline-none text-base bg-transparent" />
            <button aria-label="Search properties" className="flex items-center gap-2 bg-crimson rounded-xl p-4 sm:px-7 text-white hover:bg-charcoal transition-colors">
              <Search size={19} /><span className="hidden sm:inline font-medium">Search</span>
            </button>
          </div>
        </form>
        <div className="absolute bottom-8 flex items-center gap-4 left-5 right-5 sm:inset-x-10 lg:inset-x-16">
          <a href="#featured" className="inline-flex items-center gap-2 text-sm hover:underline">
            <ArrowDown size={16} />Explore listings
          </a>
          <span aria-live="polite" className="ml-auto text-xs tracking-widest">
            <span className="sr-only">{photos[photo][1]}</span>0{photo + 1} / 0{photos.length}
          </span>
          <div className="flex gap-2">
            {[-1, 1].map(step => (
              <button key={step} aria-label={step < 0 ? 'Previous scene' : 'Next scene'}
                className="rounded-full border border-white/60 p-3 hover:bg-white hover:text-charcoal transition-colors"
                onClick={() => setPhoto(i => (i + step + photos.length) % photos.length)}>
                {step < 0 ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
