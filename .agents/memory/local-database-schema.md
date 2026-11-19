---
name: Local database schema updates
description: How this workspace's development Postgres database tracks schema changes.
---

The development database has the application's tables but no `public.__drizzle_migrations` journal. Applying generated migrations there with Drizzle's migration runner is not reliable; use `pnpm --filter @workspace/db run push` for additive local schema updates, while retaining generated migration files for tracked changes.

**Why:** The local database schema was already present without a migration journal, so the migration runner could not identify which historical migrations had been applied.

**How to apply:** Check the current schema before changing it. Prefer `drizzle-kit generate` for a checked-in migration, then use `push` for the local development database when needed.
