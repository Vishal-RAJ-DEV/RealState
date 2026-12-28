'use client';

import { useLocationHash } from '@/hooks/use-location-hash';
import AccountNav from '@/components/layout/AccountNav';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { formatAmount, listingStatuses, statusLabels } from '@/lib/listing-values';
import type { Property } from '@/types';
import {
  ArrowLeft, Bell, Plus, Building2, Eye, Phone, MoreVertical,
  Heart, Trash2, MessageSquare, Mail, Calendar,
} from 'lucide-react';
import { useApp } from '@/store/PropertyContext';
import PropertyCard from '@/components/property/PropertyCard';

type Stage = 'NEW' | 'CONTACTED' | 'CLOSED';
type Inquiry = {
  id: string; status: Stage; readAt: string | null; createdAt: string; message: string | null;
  buyer: { name: string; email: string; phone: string };
  property: { id: string; title: string; price: number; city: string; image: string | null };
};

export default function DashboardPage() {
  const router = useRouter();
  const { state, logout, savedLoading, savedError, getSavedProperties, deleteProperty, updateProperty } = useApp();
  const savedProperties = getSavedProperties();
  const [showMenu, setShowMenu] = useState<string | null>(null);
  const [myListings, setMyListings] = useState<Property[]>([]);
  const [leads, setLeads] = useState<Inquiry[]>([]);
  const [stage, setStage] = useState('ALL');
  const [inboxError, setInboxError] = useState('');
  const [updating, setUpdating] = useState(false);
  const unread = leads.filter(lead => !lead.readAt).length;
  const visible = leads.filter(lead => stage === 'ALL' || (stage === 'UNREAD' ? !lead.readAt : lead.status === stage));
  const hash = useLocationHash();
  const [inboxExpanded, setShowLeads] = useState<boolean>();
  const showLeads = inboxExpanded ?? hash === '#inquiries';
  const [mutationError, setMutationError] = useState('');
  const [loading, setLoading] = useState(true);

  const [listingError, setListingError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const filteredListings = myListings.filter(item => statusFilter === 'ALL' || item.status === statusFilter);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function fetchMyListings() {
      setLoading(true);
      setListingError(false);
      try {
        const res = await fetch('/api/properties/my-listings', { signal, cache: 'no-store' });
        if (!res.ok) throw new Error('Listing request failed');
        const data = await res.json();
        if (!signal.aborted) setMyListings(data.properties);
      } catch {
        if (!signal.aborted) setListingError(true);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    void fetchMyListings();
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    if (!showMenu) return;
    const dismiss = (event: PointerEvent) => {
      if (!(event.target instanceof Element && event.target.closest('[data-listing-menu]'))) setShowMenu(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowMenu(null);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [showMenu]);

  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function loadInbox() {
      if (pending || updating || document.hidden) return;
      pending = true;
      try {
        const response = await fetch('/api/leads/received', { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error();
        const rows = await response.json();
        if (!controller.signal.aborted) {
          setLeads(rows);
          setInboxError('');
        }
      } catch {
        if (!controller.signal.aborted) setInboxError('Could not refresh inquiries.');
      } finally {
        pending = false;
      }
    }
    loadInbox();
    const timer = setInterval(loadInbox, 60000);
    document.addEventListener('visibilitychange', loadInbox);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', loadInbox);
    };
  }, [updating]);

  useEffect(() => {
    if (hash === '#inquiries') document.getElementById('inquiries')?.scrollIntoView();
  }, [hash]);

  async function updateLead(id: string, change: { status?: Stage; read?: boolean }) {
    setUpdating(true);
    setMutationError('');
    try {
      const response = await fetch('/api/leads/received', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...change }),
      });
      if (!response.ok) throw new Error();
      setLeads(rows => rows.map(row => row.id === id ? {
        ...row, status: change.status ?? row.status, readAt: change.read === false ? null : new Date().toISOString(),
      } : row));
    } catch {
      setMutationError('Could not update inquiry. Try again.');
    } finally {
      setUpdating(false);
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this property? This action cannot be undone.')) return;
    try {
      setMutationError('');
      await deleteProperty(id);
      setLeads(prev => prev.filter(lead => lead.property.id !== id));
      setMyListings(prev => prev.filter(p => p.id !== id));
    } catch (error) {
      setMutationError('Could not delete the listing. Try again.');
    }
  };

  const displayStats = [
    { label: 'My Listings', value: loading || listingError ? '—' : myListings.length, icon: Building2, color: 'bg-crimson/10 text-crimson' },
    { label: 'Total Views', value: loading || listingError ? '—' : myListings.reduce((sum, p) => sum + p.views, 0), icon: Eye, color: 'bg-blue-50 text-blue-600' },
    { label: 'Inquiries', value: inboxError ? '—' : leads.length, icon: Phone, color: 'bg-green-50 text-green-600' },
    { label: 'Saved', value: savedProperties.length, icon: Heart, color: 'bg-amber-50 text-amber-600' },
  ];

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="min-h-screen bg-cream">
      <div className="fixed top-0 left-0 right-0 z-50 bg-cream/95 backdrop-blur-md border-b border-border-subtle">
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="flex items-center justify-between h-16">
            <div className="flex min-w-0 items-center gap-3 sm:gap-5">
              <Link
                href="/"
                aria-label="PropFinder home"
                className="shrink-0 font-serif text-xl font-semibold tracking-tight text-charcoal transition-colors hover:text-crimson"
              >
                PropFinder
              </Link>
              <span aria-hidden="true" className="hidden h-6 w-px bg-border-subtle sm:block" />
              <h1 className="truncate font-serif text-lg text-charcoal sm:text-xl">My Dashboard</h1>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Link
                href="/"
                className="hidden items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-crimson sm:inline-flex"
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Back to Website
              </Link>
              <button
                type="button"
                aria-label={`Notifications, ${unread} unread`}
                onClick={() => {
                  setStage(unread ? 'UNREAD' : 'ALL');
                  setShowLeads(true);
                  document.getElementById('inquiries')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-charcoal/5 transition-colors hover:bg-charcoal/10"
              >
                <Bell size={18} />
                {unread > 0 && <span className="absolute -right-1 -top-1 rounded-full px-1.5 text-xs bg-crimson text-white">{unread}</span>}
              </button>
              <button
                onClick={logout}
                className="text-sm text-muted-foreground hover:text-crimson transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="pt-20 pb-32 px-4 sm:px-6 lg:px-10 max-w-[1440px] mx-auto">
        <AccountNav />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 [overflow-wrap:anywhere]"
        >
          <h2 className="font-serif text-2xl sm:text-3xl text-charcoal">
            {greeting()}, {state.currentUser?.name || 'there'}
          </h2>
          <p className="text-muted-foreground mt-1">Here&apos;s what&apos;s happening with your properties</p>
        </motion.div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          {displayStats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white rounded-xl p-5 border border-border-subtle"
            >
              <div className={`w-10 h-10 rounded-lg ${stat.color} flex items-center justify-center mb-3`}>
                <stat.icon size={20} />
              </div>
              <div className="font-serif text-2xl text-charcoal">{stat.value}</div>
              <div className="text-xs text-muted-foreground">{stat.label}</div>
            </motion.div>
          ))}
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-serif text-xl text-charcoal">My Listings</h3>
              <button
                onClick={() => router.push('/post')}
                className="flex items-center gap-1.5 text-sm font-medium text-crimson hover:underline"
              >
                <Plus size={16} />
                Add new
              </button>
            </div>

            {mutationError && <p role="alert" className="text-crimson">{mutationError}</p>}
            {myListings.length > 0 && (
              <label className="flex items-center gap-3 text-sm mb-4">
                Listing status
                <select className="border rounded-lg bg-white px-3 py-2" value={statusFilter}
                  onChange={event => setStatusFilter(event.target.value)}>
                  <option value="ALL">All ({myListings.length})</option>
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label} ({myListings.filter(p => p.status === value).length})</option>
                  ))}
                </select>
              </label>
            )}
            {listingError ? (
              <div role="alert" className="rounded-xl p-6 bg-white">
                Could not load your listings.
                <button className="ml-2 underline text-crimson" onClick={() => setRetry(value => value + 1)}>Retry</button>
              </div>
            ) : loading ? (
              <div className="bg-white rounded-xl p-8 border border-border-subtle text-center">
                <div className="w-8 h-8 border-2 border-charcoal/20 border-t-charcoal rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Loading your listings...</p>
              </div>
            ) : myListings.length > 0 && filteredListings.length === 0 ? (
              <p role="status">No listings match this status.</p>
            ) : myListings.length === 0 ? (
              <div className="bg-white rounded-xl p-8 border border-border-subtle text-center">
                <Building2 size={40} className="mx-auto text-charcoal/20 mb-3" />
                <p className="text-charcoal font-medium mb-1">No listings yet</p>
                <p className="text-sm text-muted-foreground mb-4">Post your first property to get started</p>
                <button
                  onClick={() => router.push('/post')}
                  className="bg-crimson text-white px-6 py-2.5 rounded-lg font-medium text-sm"
                >
                  Post Property
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredListings.map((property) => (
                  <motion.div
                    key={property.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-white rounded-xl p-3 sm:p-4 border border-border-subtle flex items-center gap-2 sm:gap-4"
                  >
                    <Link href={`/property/${property.id}`} className="block shrink-0">
                      <Image
                        src={property.images[0] || '/images/placeholder.svg'}
                        alt={property.title}
                        width={56}
                        height={56}
                        className="w-14 h-14 rounded-lg object-cover"
                      />
                    </Link>
                    <div className="flex-1 min-w-0 [overflow-wrap:anywhere]">
                      <Link href={`/property/${property.id}`}>
                        <h4 className="font-medium text-charcoal text-sm truncate hover:text-crimson transition-colors">
                          {property.title}
                        </h4>
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {formatAmount(property.price)}{property.listingType === 'Rent' && '/mo'} &middot; {property.location}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {property.type === 'PG_ROOM' ? 'PG Room' : property.type === 'PLOT' ? 'Plot' : 'Flat'}
                        {' '}&middot; {property.listingType}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium shrink-0 ${
                      property.status === 'ACTIVE'
                        ? 'bg-green-50 text-green-600'
                        : property.status === 'SOLD'
                          ? 'bg-charcoal/10 text-charcoal'
                          : 'bg-amber-50 text-amber-600'
                    }`}>
                      {statusLabels[property.status]}
                    </span>
                    <div className="relative shrink-0" data-listing-menu>
                      <button
                        aria-label={`Actions for ${property.title}`}
                        aria-expanded={showMenu === property.id}
                        onClick={() => setShowMenu(showMenu === property.id ? null : property.id)}
                        className="w-8 h-8 rounded-full hover:bg-charcoal/5 flex items-center justify-center"
                      >
                        <MoreVertical size={16} />
                      </button>
                      {showMenu === property.id && (
                        <div className="absolute right-0 top-full mt-1 bg-white border border-border-subtle rounded-lg shadow-lg py-1 z-10 w-44">
                          <Link
                            href={`/edit/${property.id}`}
                            className="w-full text-left px-3 py-2 text-sm text-charcoal hover:bg-charcoal/5 flex items-center gap-2"
                          >
                            <Eye size={14} />
                            View / Edit
                          </Link>
                          {listingStatuses(property.listingType === 'Sale' ? 'SALE' : 'RENT').map((s) => (
                            s !== property.status && (
                              <button
                                key={s}
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  setShowMenu(null);
                                  try {
                                    setMutationError('');
                                    const updated = await updateProperty(property.id, { status: s });
                                    setMyListings(prev => prev.map(p => p.id === property.id ? updated : p));
                                  } catch {
                                    setMutationError('Could not update the status. Try again.');
                                  }
                                }}
                                className="w-full text-left px-3 py-2 text-sm text-charcoal hover:bg-charcoal/5 flex items-center gap-2"
                              >
                                Mark as {statusLabels[s]}
                              </button>
                            )
                          ))}
                          <button
                            onClick={(e) => { e.stopPropagation(); setShowMenu(null); handleDelete(property.id); }}
                            className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                          >
                            <Trash2 size={14} />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}

                <button
                  onClick={() => router.push('/post')}
                  className="w-full py-4 border-2 border-dashed border-border-subtle rounded-xl flex items-center justify-center gap-2 text-muted-foreground hover:border-charcoal/30 hover:text-charcoal transition-colors"
                >
                  <Plus size={18} />
                  <span className="text-sm font-medium">Add new property</span>
                </button>
              </div>
            )}
          </div>

          <div className="lg:w-[360px] min-w-0 shrink-0 space-y-8 [overflow-wrap:anywhere]">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-serif text-xl text-charcoal">Saved Properties</h3>
                {savedProperties.length > 0 && (
                  <Link href="/saved" className="text-sm text-crimson hover:underline">
                    View all
                  </Link>
                )}
              </div>

              {savedLoading ? <p role="status">Loading saved properties…</p> : savedError && !savedProperties.length ? <p>{savedError}</p> : savedProperties.length === 0 ? (
                <div className="bg-white rounded-xl p-8 border border-border-subtle text-center">
                  <Heart size={40} className="mx-auto text-charcoal/20 mb-3" />
                  <p className="text-charcoal font-medium mb-1">No saved properties</p>
                  <p className="text-sm text-muted-foreground mb-4">
                    Properties you save will appear here
                  </p>
                  <button
                    onClick={() => router.push('/search')}
                    className="text-sm text-crimson hover:underline"
                  >
                    Browse properties
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                  {savedProperties.slice(0, 4).map((property, i) => (
                    <PropertyCard key={property.id} property={property} index={i} />
                  ))}
                </div>
              )}
            </div>

            <div id="inquiries" className="scroll-mt-24">
              <button
                onClick={() => setShowLeads(!showLeads)}
                className="flex items-center justify-between w-full mb-4"
              >
                <h3 className="font-serif text-xl text-charcoal">Received Leads</h3>
                <span className="text-sm text-crimson">{showLeads ? 'Hide' : `View (${leads.length})`}</span>
              </button>

              {inboxError && <p role="alert">{inboxError}</p>}
              {showLeads && (
                <select aria-label="Filter inquiries" value={stage} onChange={e => setStage(e.target.value)}
                  className="rounded-lg p-2 border mb-3 text-sm w-full">
                  <option value="ALL">All inquiries</option>
                  <option value="UNREAD">Unread</option>
                  <option value="NEW">New</option>
                  <option value="CONTACTED">Contacted</option>
                  <option value="CLOSED">Closed</option>
                </select>
              )}
              {showLeads && !inboxError && leads.length === 0 && (
                <div className="bg-white rounded-xl p-8 border border-border-subtle text-center">
                  <MessageSquare size={40} className="mx-auto text-charcoal/20 mb-3" />
                  <p className="text-charcoal font-medium mb-1">No leads yet</p>
                  <p className="text-sm text-muted-foreground">Inquiries from buyers will appear here</p>
                </div>
              )}

              {showLeads && leads.length > 0 && (
                <div className="space-y-3">
                  {!visible.length && <p>No matching inquiries.</p>}
                  {visible.map((lead) => (
                    <div key={lead.id} className="bg-white rounded-xl p-4 border border-border-subtle">
                      <div className="flex items-start gap-3 mb-2">
                        {lead.property?.image && (
                          <Image
                            src={lead.property.image}
                            alt={lead.property.title}
                            width={40}
                            height={40}
                            className="w-10 h-10 rounded-lg object-cover shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-charcoal text-sm truncate"><Link href={`/property/${lead.property.id}`}>{lead.property.title}</Link></p>
                          <p className="text-xs text-muted-foreground">{lead.property?.city} &middot; {formatAmount(lead.property?.price || 0)}</p>
                        </div>
                      </div>
                      <div className="space-y-1 text-sm text-charcoal/80">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{lead.buyer?.name}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Mail size={12} />
                          <a className="hover:underline" href={`mailto:${lead.buyer.email}`}>{lead.buyer.email}</a>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Phone size={12} />
                          <a className="hover:underline" href={`tel:${lead.buyer.phone.replace(/[^+0-9]/g, "")}`}>{lead.buyer.phone}</a>
                        </div>
                        {lead.message && (
                          <p className="text-xs text-muted-foreground mt-1 italic">&ldquo;{lead.message}&rdquo;</p>
                        )}
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                          <Calendar size={12} />
                          {new Date(lead.createdAt).toLocaleDateString()}
                          {!lead.readAt && <span className="text-crimson">Unread</span>}
                        </div>
                        <div className="flex flex-wrap gap-3 pt-2">
                          <select aria-label={`Status for ${lead.buyer.name}`} disabled={updating}
                            value={lead.status} className="rounded border p-1"
                            onChange={e => updateLead(lead.id, { status: e.target.value as Stage })}>
                            <option value="NEW">New</option>
                            <option value="CONTACTED">Contacted</option>
                            <option value="CLOSED">Closed</option>
                          </select>
                          <button className="text-crimson" disabled={updating}
                            onClick={() => updateLead(lead.id, { read: !lead.readAt })}>
                            {lead.readAt ? 'Mark unread' : 'Mark read'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
