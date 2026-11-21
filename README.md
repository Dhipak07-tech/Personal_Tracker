# Daymark — Personal Work Tracker

Daymark is a private, single-user weekly planner and daily time log built with React, TypeScript, Vite, Tailwind CSS, Supabase, and Vercel.

## Start locally

1. Install Node.js 20.19+ (or 22.12+) and npm.
2. Copy `.env.example` to `.env.local` and fill in your Supabase project URL and publishable (formerly anon) key.
3. In Supabase, run `supabase/migrations/202610230001_initial_schema.sql` in the SQL Editor, or install the Supabase CLI and run `supabase db push` after linking your project.
4. In Supabase Authentication settings, enable email/password sign-in. For a private instance, turn off public sign-ups after creating your account.
5. Run `npm install`, then `npm run dev`.

The client uses only the publishable key. Row Level Security binds every record to the signed-in Supabase user. Never use a service-role key in a browser environment.

## Build and deploy

- `npm run build` performs a TypeScript project build and creates the Vite production bundle in `dist/`.
- Import the repository into Vercel, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the project environment, then deploy. `vercel.json` sends app routes back to the SPA entry point.
- Keep the Supabase database separate from Vercel hosting; this is where plans and logs persist.

## Data model

- `work_items` stores reusable activities; archive instead of deleting so historical logs remain attached.
- `weekly_plans` and `weekly_plan_items` define the work expected every day in a Monday-start week.
- `daily_logs` stores one status and non-negative integer minute count per activity and local calendar date.
- RLS policies scope reads and writes to `auth.uid()`, with ownership checks across plan items and work items.

The app stores calendar days as `YYYY-MM-DD`/PostgreSQL `date`, avoiding UTC conversion around midnight. Daily completion is completed planned items divided by planned items; missing logs are not treated as zero. Weekly average and aggregate completion are shown as separate measures.

## Project structure

- `src/lib/date-utils.ts`: local date keys, Monday-based week helpers, duration formatting.
- `src/lib/calculations.ts`: pure day summary and average calculations.
- `src/lib/supabase.ts`: browser client initialized from public environment values.
- `supabase/migrations/`: database schema, constraints, and RLS policies.

## Notes

Private records require a configured Supabase project and an authenticated account. A new Supabase project must apply the SQL migration before the app can read or write records. Set Vercel's SPA rewrite and environment values before publishing.
