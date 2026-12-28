# Phase 6 rollout

This release uses the existing database schema. Keep the public origin in
`NEXTAUTH_URL` correct at build time. If the site uses a different canonical
origin, set `NEXT_PUBLIC_SITE_URL` to that absolute URL before building.
Check the canonical links on a public page and a listing after deployment.
Both listing routes point to `/property/<id>`.

Review the content in `src/lib/site-pages.ts` before publishing. The legal
pages describe the current application and need owner review. Update the
careers and press pages when there are real openings, announcements or
contact details to publish.

## Tests

Run `npm run test:site` for page content and destination checks. Run
`npm run lint` and `npm run build` for framework and type checks.

The optional browser suite changes the demo seller profile, creates and
deletes a listing, saves properties and sends local test inquiries. Start
each run from a new database and discard it afterwards. Use an isolated
checkout and a freshly seeded, disposable local database as described in
[database safety](database-safety.md). Check both database URLs, keep
external provider credentials unset, and set `NEXTAUTH_URL` to
`http://127.0.0.1:3317` before building. Leave `NEXT_PUBLIC_SITE_URL` unset.
Start the build with `npm run start -- -H 127.0.0.1 -p 3317`.

In a separate terminal, with a Python virtual environment active, run

```sh
python -m pip install playwright
python -m playwright install chromium
AUDIT_DISPOSABLE=yes python tests/site_browser.py
```

In PowerShell, set `$env:AUDIT_DISPOSABLE = "yes"` before running
`python tests/site_browser.py`. The flag only confirms the test target.
It cannot detect the server's database connection.

## Listing behavior

- The HTML and metadata share a request-scoped database read. Avoid a
  streaming loading boundary above the lookup so missing listings return
  HTTP 404 before headers are sent.
- The browser posts a view after mounting the listing. The count measures
  page opens, not unique visitors. Direct API reads retain the previous
  counting behavior. Seller previews use the authenticated preview query.
- Sold and rented listings remain accessible by link. New inquiries return
  HTTP 409 until the owner reactivates the listing.

## Frontend review

| Finding | Behavior to verify |
| --- | --- |
| Profile settings were embedded in the seller dashboard. | Open `/profile` from the account navigation. Update contact details and reload. Open Account security for password and verification actions. |
| Buyers could send inquiries but had no history. | Open `/inquiries`. The server selects messages by signed-in buyer ID, newest first. Guest messages stay separate. Deleting a listing removes its inquiries under the existing database cascade. |
| Saved listings lacked side-by-side comparison. | Select two or three on `/saved`. Compare price, availability, location, area, beds, bathrooms and amenities. Selection lasts for this visit. |
| The city dropdown came from a fixed list. | Check `/search` after publishing a listing in a new city. The options come from active inventory when the route renders. |
| List view showed vertically stacked cards. | On tablet and desktop, switch between grid and list. The latter puts details next to the photo. Phones keep a single column. |
| The mobile posting transition briefly exceeded the viewport. | Move through the form and check that the heading stays visible and the final field clears the fixed controls. |

The homepage uses the existing local property photos as illustrations.
The scene controls change the background only. Search results and featured
listings use the properties API. Profile updates use the profile API and
refresh the session. Sent history uses a server-side Prisma read. This
release adds no third-party service or database migration.
