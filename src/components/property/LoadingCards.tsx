export default function LoadingCards() {
  return (
    <div role="status" className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <span className="sr-only">Loading properties…</span>
      {Array.from({ length: 8 }, (_, index) => (
        <div aria-hidden key={index} className="bg-white rounded-2xl overflow-hidden border border-border-subtle motion-safe:animate-pulse">
          <div className="aspect-[4/3] bg-charcoal/5" />
          <div className="p-4 space-y-3">
            <div className="h-6 bg-charcoal/5 rounded w-3/4" />
            <div className="h-4 bg-charcoal/5 rounded w-1/2" />
            <div className="h-5 bg-charcoal/5 rounded w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
