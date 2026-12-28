'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, LayoutDashboard, Send, UserRound } from 'lucide-react';

const links = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/saved', label: 'Saved', icon: Heart },
  { href: '/inquiries', label: 'Sent inquiries', icon: Send },
  { href: '/profile', label: 'Profile', icon: UserRound },
];

export default function AccountNav() {
  const path = usePathname();
  return (
    <nav aria-label="My account" className="grid grid-cols-4 mb-8 border-b border-charcoal/15 sm:flex sm:gap-7">
      {links.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} prefetch={false}
          aria-current={path === href ? 'page' : undefined}
          className="flex flex-col sm:flex-row items-center text-center justify-center gap-1 sm:gap-2 py-3 text-[11px] sm:text-sm font-medium border-b-2 border-transparent text-charcoal/70 hover:text-crimson aria-[current=page]:text-crimson aria-[current=page]:border-crimson transition-colors">
          <Icon size={17} aria-hidden />{label}
        </Link>
      ))}
    </nav>
  );
}
