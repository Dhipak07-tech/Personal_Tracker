# Supabase Setup Guide

Daymark uses Supabase for PostgreSQL storage, Email/Password authentication, and Row Level Security (RLS).

---

## 1. Apply Database Migrations

Apply the migrations in order in **Supabase Dashboard → SQL Editor** (or via `supabase db push` with the Supabase CLI):

1. `supabase/migrations/202610230001_initial_schema.sql`
2. `supabase/migrations/202612100001_hardening_and_daily_overrides.sql`
3. `supabase/migrations/202612100002_revoke_anon_and_index_fk.sql`
4. `supabase/migrations/202612100003_v2_daily_planning_and_estimates.sql`

Both migrations are non-destructive and safe to run on a fresh Supabase project.

### Schema Overview

| Table | Purpose | Key Constraints & Relationships |
| :--- | :--- | :--- |
| `public.work_items` | Reusable user activities | `user_id -> auth.users(id)` (`on delete cascade`), `is_archived` flag preserves history |
| `public.weekly_plans` | Monday-start week plan header | `extract(isodow from week_start) = 1`, `unique(user_id, week_start)` |
| `public.weekly_plan_items` | Activities included in a week | `weekly_plan_id -> weekly_plans(id)` (`cascade`), `work_item_id -> work_items(id)` (`restrict`) |
| `public.daily_plan_overrides` | Per-date include/exclude overrides | `unique(user_id, plan_date, work_item_id)`, `work_item_id` (`restrict`) |
| `public.daily_logs` | Time & status per activity and date | `unique(user_id, log_date, work_item_id)`, `duration_minutes >= 0`, check constraints for `completed` duration > 0 and `not_completed` non-empty reason |

---

## 2. Row Level Security (RLS)

RLS is enabled on all four tables:

- Every query and mutation is scoped to `(select auth.uid())`.
- `weekly_plan_items`, `daily_plan_overrides`, and `daily_logs` verify cross-table ownership of the referenced `work_item_id` / `weekly_plan_id` so one user cannot attach or read another user's records.
- `on delete restrict` on `work_item_id` prevents accidental deletion of activities that have historical logs; archiving sets `is_archived = true` instead.

---

## 3. Authentication Settings

1. Go to **Authentication → Providers → Email** and enable **Email** sign-in.
2. Under **Authentication → URL Configuration**:
   - Set **Site URL** to your production Vercel URL (`https://your-app.vercel.app`).
   - Add `http://localhost:5173/` (local dev) and `https://your-app.vercel.app/**` to **Redirect URLs**.
3. *(Optional for single-user private instance)* After registering your own account, disable **Enable new user sign-ups** in Supabase Auth settings.
4. **Never** use or expose the Supabase `service_role` key in frontend code or `.env.local`. Only the public `VITE_SUPABASE_ANON_KEY` (publishable key) is used by the browser and Android app.
