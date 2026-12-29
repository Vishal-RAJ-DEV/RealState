# Production readiness

Phase 7D adds no migration. Phase 8A requires the eleventh migration before deployment. See [admin access](admin-access.md).
Run the existing local development commands with localhost as usual.

## Release checklist

1. Use Node 24. Provide configuration through the host's secret settings.
   Keep local secrets in .env.local. Set DATABASE_URL for application traffic
   and DIRECT_URL for Prisma tooling before npm ci. Confirm both target the
   intended database. The configuration check validates URL syntax only.
2. Set NEXTAUTH_URL or AUTH_URL to the public HTTPS origin with no path.
   Set NEXT_PUBLIC_SITE_URL to the same origin if used. Build with the final
   public values. Set one random AUTH_SECRET or NEXTAUTH_SECRET with at least
   32 characters. Changing the secret signs existing users out.
3. Set Google, Resend and Cloudinary credentials in complete groups as shown
   in .env.example. An entirely missing group produces a warning. Treat a
   warning as a release blocker for any feature you intend to offer.
   Verify the sender, Google callback and uploads in staging. Configuration
   validation never calls these providers or tests email delivery.
4. Run the following from a clean checkout with production settings.

```sh
npm ci
npm run check:production
npx prisma migrate status
npm run build:production
```

The production build command includes the configuration check. Vercel
production builds also check automatically through next.config.mjs. Other
hosts should use npm run build:production as the build command. Use npm
start for a self-hosted Next.js server. Do not enable ALLOW_DEMO_SEED in
production. If migrations are pending, review the migration guidance and
back up the database before applying them. The checks never migrate or seed.

## Health monitoring

| Endpoint | Healthy | Failure response |
| --- | --- | --- |
| GET /api/health/live | 200 with status ok | Server unreachable or unexpected HTTP error |
| GET /api/health/ready | 200 with status ready | 503 with status unavailable |

Use liveness for process restarts and readiness for traffic routing. A
database outage should remove an instance from rotation without restarting
it. The readiness check requires the runtime database URL and session secret.
It uses Prisma to check access to selected schema columns without fetching
customer data. It does not verify writes, every migration or external services.
Concurrent checks share a query per process. Results are reused for three
seconds. The probe waits up to two seconds once the handler starts.

Configure the hosting platform or an uptime service to poll readiness every
30 seconds with a five-second client timeout. Alert on three consecutive
failures. This repository does not provision an external monitoring account,
persist logs or send on-call notifications.

## Incident response

- For a 503, check runtime configuration and the database connection, then
  run npx prisma migrate status with the intended migration credentials.
  Compare the application and migration database targets. Check pool capacity.
  After recovery, verify readiness again after the three-second cache expires.
- For API errors, search the hosting logs for the X-Request-Id response
  value. For a rendering failure, use the numeric error reference shown
  by the error page when available. Group failures by event and release.
- Watch readiness.failed and readiness.recovered for transitions. Investigate
  mail.rejected and mail.unreachable separately from database incidents.
  Application events omit raw messages, headers, addresses and tokens.
  Review platform and framework log settings separately.
- Roll back to the previous tested build if the incident follows a release.
  No database rollback is needed for Phase 7D.
