'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search, Plus, Menu, X, Home, Heart, User } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useApp } from '@/store/PropertyContext';

const UserAvatarMenu = dynamic(() => import('./UserAvatarMenu').then(module => module.UserAvatarMenu), {
  loading: () => <span aria-hidden className="block size-10 rounded-full bg-charcoal/10" />,
});

export default function Navbar() {
  const pathname = usePathname();
  return <Navigation key={pathname} pathname={pathname} />;
}

function Navigation({ pathname }: { pathname: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { state, logout } = useApp();
  const isHome = pathname === '/';

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);


  useEffect(() => {
    if (!mobileMenuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [mobileMenuOpen]);

  const hasPageHeader = /^\/(property|properties|edit)\//.test(pathname)
    || pathname === '/dashboard' || pathname === '/post';

  if (pathname === '/login' || pathname === '/signup') {
    return null;
  }

  const navBg = scrolled || mobileMenuOpen
    ? 'bg-surface-glass/95 backdrop-blur-md shadow-subtle'
    : isHome
      ? 'bg-transparent'
      : 'bg-cream/95 backdrop-blur-md';

  const textColor = !scrolled && !mobileMenuOpen && isHome ? 'text-cream' : 'text-charcoal';

  const navLinks = [
    { label: 'Buy', to: '/search?type=Buy' },
    { label: 'Rent', to: '/search?type=Rent' },
    { label: 'PG', to: '/search?type=PG' },
    { label: 'About', to: '/about' },
  ];

  return (
    <>
      {!hasPageHeader && <nav aria-label="Primary"
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${navBg}`}
      >
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="flex items-center justify-between h-16 lg:h-20">
            <Link href="/" className={`font-serif text-xl lg:text-2xl font-semibold ${textColor} tracking-tight`}>
              PropFinder
            </Link>

            <div className="hidden lg:flex items-center gap-8">
              {navLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.to}
                  className={`text-sm font-medium ${textColor} hover:opacity-70 transition-opacity`}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            <div className="hidden lg:flex items-center gap-4">
              {state.isAuthenticated ? (
                <>
                  <Link href="/saved" aria-label="Saved properties" className={textColor}><Heart size={20} /></Link>
                  <Link href="/dashboard" className={`text-sm font-medium ${textColor} hover:opacity-70 transition-opacity`}>Dashboard</Link>
                  <UserAvatarMenu name={state.currentUser?.name} email={state.currentUser?.email} image={state.currentUser?.avatar} />
                </>
              ) : (
                <Link
                  href="/login"
                  className={`text-sm font-medium ${textColor} hover:opacity-70 transition-opacity`}
                >
                  Sign In
                </Link>
              )}
              <Link
                href="/post"
                className="bg-crimson text-white text-sm font-medium px-5 py-2.5 rounded-full hover:bg-crimson/90 transition-colors"
              >
                Post Property
              </Link>
            </div>

            <button
              ref={trigger}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className={`lg:hidden p-2 ${textColor}`}
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </nav>}

      {!hasPageHeader && mobileMenuOpen && (
        <div
          aria-label="Mobile menu" role="navigation" className="menu-panel fixed inset-0 z-40 bg-charcoal pt-20 pb-28 overflow-y-auto"
        >
          <div className="flex flex-col items-center gap-4 pt-6">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className="text-cream text-2xl font-serif hover:text-crimson transition-colors"
              >
                {link.label}
              </Link>
            ))}
            <div className="w-16 h-px bg-cream/20 my-4" />
            {state.isAuthenticated ? (
              <>
                {state.canViewAdmin && (
                  <Link href="/admin" prefetch={false} onClick={() => setMobileMenuOpen(false)}
                    className="text-cream text-2xl font-serif hover:text-crimson transition-colors">Administration</Link>
                )}
                <Link href="/profile" onClick={() => setMobileMenuOpen(false)} className="text-cream text-2xl font-serif">Profile</Link>
                <Link href="/saved" onClick={() => setMobileMenuOpen(false)} className="text-cream text-2xl font-serif">Saved</Link>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-cream text-2xl font-serif hover:text-crimson transition-colors"
                >
                  Dashboard
                </Link>
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="text-cream text-2xl font-serif hover:text-crimson transition-colors"
                >
                  Logout
                </button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="text-cream text-2xl font-serif hover:text-crimson transition-colors"
              >
                Sign In
              </Link>
            )}
            <Link
              href="/post"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-4 bg-crimson text-white px-8 py-3 rounded font-medium"
            >
              Post Property
            </Link>
          </div>
        </div>
      )}

      <div role="navigation" aria-label="Quick links" className="fixed bottom-0 left-0 right-0 z-50 bg-cream/95 backdrop-blur-md border-t border-border-subtle lg:hidden">
        <div className="flex items-center justify-around h-16">
          <Link href="/" className={`flex min-h-11 min-w-11 justify-center flex-col items-center gap-0.5 ${pathname === '/' ? 'text-crimson' : 'text-charcoal/80'}`}>
            <Home size={20} />
            <span className="text-xs font-medium">Home</span>
          </Link>
          <Link href="/search" className={`flex min-h-11 min-w-11 justify-center flex-col items-center gap-0.5 ${pathname === '/search' ? 'text-crimson' : 'text-charcoal/80'}`}>
            <Search size={20} />
            <span className="text-xs font-medium">Search</span>
          </Link>
          <Link href="/post" className={`flex min-h-11 min-w-11 justify-center flex-col items-center gap-0.5 ${pathname === '/post' ? 'text-crimson' : 'text-charcoal/80'}`}>
            <Plus size={20} />
            <span className="text-xs font-medium">Post</span>
          </Link>
          <Link href="/saved" className={`flex min-h-11 min-w-11 justify-center flex-col items-center gap-0.5 ${pathname === '/saved' ? 'text-crimson' : 'text-charcoal/80'}`}>
            <Heart size={20} />
            <span className="text-xs font-medium">Saved</span>
          </Link>
          <Link href={state.isAuthenticated ? '/profile' : '/login'} className={`flex min-h-11 min-w-11 justify-center flex-col items-center gap-0.5 ${pathname === '/profile' || pathname === '/login' || pathname === '/signup' ? 'text-crimson' : 'text-charcoal/80'}`}>
            <User size={20} />
            <span className="text-xs font-medium">Profile</span>
          </Link>
        </div>
      </div>
    </>
  );
}
