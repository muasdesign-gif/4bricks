# Vercel deployment

The app can be deployed once and then opened from its Vercel URL without running code each day.

## Required Supabase settings

In the Vercel project settings, add these environment variables for Production:

- `VITE_SUPABASE_URL` — the Supabase project's URL.
- `VITE_SUPABASE_ANON_KEY` — the Supabase anon/public key.

Find both in Supabase under **Project Settings → API**. Never use or upload the `service_role` key. The `.env` files are excluded from Vercel uploads; only enter these values in Vercel's environment-variable settings.

## Publish

From the project folder, run `npx.cmd vercel` once and sign in to your Vercel account when prompted. Link this folder as a new project. Then add the Supabase variables above in Vercel, and run:

```powershell
npx.cmd vercel --prod
```

Vercel will print the permanent production URL. Open that URL whenever you need the app; the PC and development server do not need to stay on.

The Vercel CLI uploads the project files to Vercel to build and host the app. Review the files before approving the upload.
