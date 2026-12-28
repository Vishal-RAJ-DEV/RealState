# Phase 7A installation and verification

Use Node 24 for the tested environment. The package manifest also permits
Node 22.12 or later within the 22.x series. Stop any running development
server before replacing dependencies, particularly on Windows.

Keep the existing environment variables. Prisma reads DIRECT_URL during
generation. Run `npm ci` from the repository root with the committed lockfile.
The postinstall script generates Prisma Client. This change introduces no
schema change, migration or need to seed an existing database.

## Verification

- Run `npm audit` and `npm audit --omit=dev` to check all packages and the
  production dependency graph separately. A clean report only covers known
  advisories at the time of the check.
- Run `npm ls --all`, `npm run lint` and `npm run build`. Next.js 16 uses
  the standalone ESLint command, so run lint separately before deploying.
- Run `npm test` with PostgreSQL binaries on PATH or PG_BIN pointing to the
  directory containing initdb and pg_ctl. The tests start disposable clusters.
  See [database testing](database-safety.md).
- Follow the [browser suite instructions](site-completion.md) with a fresh
  local test database. The suite checks response headers on actual routes.
  Before rollout, verify Google sign-in, an actual reset email and Cloudinary
  uploads in staging with real provider configuration.

## Maintenance decisions

The Next.js 16 migration uses async request parameters and src/proxy.ts.
Protected pages and API routes still perform their own account checks.
Responses prohibit framing, object embedding and cross-origin base URLs.
This is a limited CSP. It does not restrict scripts. API responses default
to private, no-store. Check third-party embedding requirements before rollout.

Prisma CLI, client and PostgreSQL adapter are aligned at 7.10.1. Two
version-scoped npm overrides replace transitive pins in the CLI toolchain.

| Parent | Dependency | Locked version |
| --- | --- | --- |
| @prisma/config 7.10.1 | effect | 3.22.6 |
| prisma 7.10.1 | mysql2 | 3.27.0 |

The app continues to use PostgreSQL. At the next Prisma upgrade, recheck
the upstream pins and remove the overrides when possible. Repeat the
clean install, both audits, generation and database tests before merging.

NextAuth remains on the v5 beta line. ESLint 9 is deprecated but the
installed React ESLint plugin declares support through 9.x. Revisit ESLint
10 when the plugin peer ranges allow it. Avoid forcing incompatible peers.
