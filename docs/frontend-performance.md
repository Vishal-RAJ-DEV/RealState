# Frontend performance and search visibility

Phase 7C needs no schema change. Keep the Phase 7B migrations in place.
Set NEXT_PUBLIC_SITE_URL to the public origin before building and use the
same value at runtime. If absent, URLs fall back to NEXTAUTH_URL, then
AUTH_URL and finally localhost. Rebuild when the origin changes.

## What to verify after deployment

- Check /robots.txt and /sitemap.xml against the public domain. The sitemap
  reads active IDs at request time and lists the canonical /property/{id}
  route once. It includes the home, search and information pages. Split
  the sitemap before passing 49,989 active listings with the current routes.
- Check a listing link preview, image and canonical URL. Active listings
  include a JSON-LD offer with INR pricing. Rental pricing is monthly.
  Sold and rented listings should have no offer and should be marked noindex.
  Search engines decide when to recrawl and how to display the page.
- Use the keyboard to skip to the main content, close the mobile menu with
  Escape and navigate to listings. Test a failed listing request and retry it.
  Select reduced motion in the OS to disable entry animations.

## Reproducing checks

Follow the [disposable browser test setup](site-completion.md). Use the same
local origin at build and runtime. Run npm test, npm run lint, npm run build
and the Chromium suite. The browser test counts decoded Next.js script
resources initiated by scripts on the guest homepage. Its 700,000-byte
limit catches accidentally shipping the whole animation library again.
This is a JavaScript size budget, independent of transfer compression.

For a mobile lab audit, use Lighthouse against the seeded production build
on localhost with the default mobile settings. Compare repeated runs on
the same machine. Check LCP, layout shift, total blocking time and the
accessibility report. Blocking time is a lab diagnostic. Evaluate real
interaction latency (INP) and other field metrics separately after launch.
