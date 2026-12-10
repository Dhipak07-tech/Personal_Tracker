# Daymark — Personal Work Tracker

Daymark is a private, single-user weekly planner, daily time log, and performance reflection app built with React 19, TypeScript, Vite, Tailwind CSS 4, Supabase, Vercel, and Capacitor Android.

Both the **Web application** and the **Android APK** share the same React codebase, Supabase backend, authentication, and PostgreSQL Row Level Security (RLS) policies.

---

## Architecture

```text
Personal_Tracker/
├── src/
│   ├── App.tsx                     # Main app shell, path routing (/ & /download), views
│   ├── App.css / index.css         # Responsive styles, light/dark themes, safe-area support
│   ├── components/
│   │   ├── ActivityForm.tsx        # Weekly & day-wise activity form with est. duration
│   │   ├── ConfirmDialog.tsx       # Accessible confirmation modal for destructive actions
│   │   └── ErrorBoundary.tsx       # Runtime error boundary
│   ├── pages/
│   │   ├── AuthScreen.tsx          # Sign in, sign up, forgot password, password recovery
│   │   ├── DownloadPage.tsx        # Dedicated /download route for Android APK & Web links
│   │   └── PlanPage.tsx            # Weekly Plan (weekday selection) & Day-wise Plan views
│   ├── lib/
│   │   ├── calculations.ts         # Day summaries, validation, override resolution, averages
│   │   ├── date-utils.ts           # Local YYYY-MM-DD keys, Monday weeks, duration helpers
│   │   ├── release-info.ts         # Published Android release metadata
│   │   └── supabase.ts             # Supabase client & network error formatting
│   └── types/daymark.ts            # Shared TypeScript domain models
├── supabase/migrations/
│   ├── 202610230001_initial_schema.sql
│   ├── 202612100001_hardening_and_daily_overrides.sql
│   ├── 202612100002_revoke_anon_and_index_fk.sql
│   └── 202612100003_v2_daily_planning_and_estimates.sql
├── android/                        # Capacitor Android Gradle project (appId: com.dhipak.daymark)
├── public/downloads/               # Hosted release APK served at /downloads/daymark-v2.0.0.apk
├── capacitor.config.ts
├── vercel.json
└── package.json
```

---

## Local Development

1. **Prerequisites:** Node.js `20.19+` / `22.12+` (verified on `v24.12.0`) and npm.
2. **Install dependencies:**
   ```bash
   npm ci
   ```
3. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and set your Supabase credentials (see [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md)).
4. **Set up Supabase:**
   Follow [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) to apply both migrations and configure Auth URLs.
5. **Start the dev server:**
   ```bash
   npm run dev
   ```

---

## Verification Commands

```bash
npm run lint    # Oxlint static analysis
npm run test    # Vitest unit + end-to-end integration tests
npm run build   # TypeScript project build + Vite production bundle
```

---

## Guides

- [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) — Schema, migrations, RLS policies, and Auth configuration
- [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md) — Required variables for local dev, Vercel, and APK builds
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Step-by-step Vercel hosting and `/download` configuration
- [ANDROID_BUILD.md](./ANDROID_BUILD.md) — Capacitor sync, debug/release APK builds, signing keys, and updates
