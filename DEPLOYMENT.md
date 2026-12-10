# Vercel Deployment Guide

Daymark deploys as a single-page Vite application on Vercel with SPA routing rewrites defined in `vercel.json`.

---

## 1. Vercel Project Settings

Import `Dhipak07-tech/Personal_Tracker` (`main` branch) into Vercel and verify these settings:

| Setting | Value |
| :--- | :--- |
| **Framework Preset** | `Vite` |
| **Root Directory** | `./` |
| **Install Command** | `npm ci` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |

`vercel.json` automatically rewrites routes (including `/download` and auth callbacks) to `/index.html`:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

---

## 2. Environment Variables on Vercel

In **Vercel Project → Settings → Environment Variables**, configure:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Apply them to **Production** (and **Preview** if using preview deployments).

> **Important:** Vite embeds `VITE_*` values at build time. After changing environment variables, trigger a new deployment so `dist/` picks them up.

---

## 3. Supabase Redirect URLs

Once Vercel assigns your production domain (for example, `https://personal-tracker-nine-murex-71.vercel.app`), update **Supabase Dashboard → Authentication → URL Configuration**:

- **Site URL:** `https://personal-tracker-nine-murex-71.vercel.app`
- **Redirect URLs:**
  - `https://personal-tracker-nine-murex-71.vercel.app/`
  - `https://personal-tracker-nine-murex-71.vercel.app/**`
  - `https://personal-tracker-a633.vercel.app/**` (if also using this domain)

This ensures email confirmation links and password reset links redirect users back to your live Daymark web app.

---

## 4. Website Download Page (`/download`)

Daymark includes a public download route at `/download`:

- Serves the signed release APK from `public/downloads/daymark-v2.0.0.apk` (accessible at `https://personal-tracker-nine-murex-71.vercel.app/downloads/daymark-v2.0.0.apk`).
- Displays the current version, release date, file size, SHA-256 checksum, installation steps, update instructions, and security notice.

---

## 5. Post-Deploy Verification Checklist

1. Open `https://your-production-domain.vercel.app` on desktop and mobile browsers.
2. Verify the login screen loads (not the `SetupScreen` env-var prompt).
3. Test registration / sign-in / password reset.
4. Create an activity, toggle it in the weekly plan, log time, save the day, and confirm Performance updates.
5. Open `https://your-production-domain.vercel.app/download` directly in a browser tab (verifies SPA rewrite works on direct navigation) and confirm the APK downloads cleanly.
