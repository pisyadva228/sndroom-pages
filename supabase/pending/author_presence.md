# Activity status — staged rollout

This feature is **not deployed**. The production database and main branch are unchanged.
The SQL is intentionally outside supabase/migrations until the user authorizes rollout and
the legal/data-localization review permits this new data category. Do not copy real data into tests.

- "Мой профиль → Приватность → Показывать, когда я в сети" is off initially for every account.
- Only opted-in, signed-in visitors in visible SNDRoom tabs refresh a single server-rounded
  timestamp about once a minute. Guests never write. No browser/OS details or activity history.
- Others can read a minute-rounded timestamp only while sharing is enabled. Disabling clears
  it in the same DB transaction. A stale tab's heartbeat cannot re-enable sharing.
- The green label means recent foreground activity (last heartbeat less than roughly two minutes),
  not an exact WebSocket-connected state. Cards, Flow, public profiles and chat header refresh
  about every 30 seconds; hidden/failed reads show no label.

## Verify before release

1. Test the SQL in a separate staging database with synthetic author cards, including anon,
   owner and unrelated logged-in user. `tests/presence-db.mjs` uses isolated PGlite.
2. Run `tests/presence-browser.mjs` against its synthetic API router (never production).
3. Confirm opt-in and withdrawal text, retention and hosting with the legal/data-localization review.
4. Only with separate permission: migrate staging first, test real Supabase API + two test accounts,
   then apply SQL and publish the frontend. Recheck RLS and advisors; never expose protected profiles.
5. Rollback: revert frontend, then run `author_presence_rollback.sql` only with approval; it deletes
   preference rows and timestamps. No existing profile/listing/chat table is modified.

Local commands (from repository root, dev-only dependencies):
- `PGLITE_MODULE=/path/to/@electric-sql/pglite/dist/index.js node tests/presence-db.mjs`
- `CHROME=/path/to/chromium node tests/presence-browser.mjs`
