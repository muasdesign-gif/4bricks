/*
# Add construction quality rates to site_settings

1. Modified table: `site_settings`
   New integer columns for construction cost calculator per-sqft rates:
   - `rate_economy` — PKR per sqft for Economy quality (default 2500)
   - `rate_standard` — PKR per sqft for Standard quality (default 3500)
   - `rate_premium` — PKR per sqft for Premium quality (default 4500)
   - `rate_luxury` — PKR per sqft for Luxury quality (default 6000)

2. Security
   - No policy changes. Existing public-read and authenticated-update policies
     on site_settings already cover the new columns.

3. Important notes
   - Defaults match the current hard-coded values in Calculator.tsx so there
     is no visible change until an admin saves new rates.
*/

ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS rate_economy  integer NOT NULL DEFAULT 2500,
  ADD COLUMN IF NOT EXISTS rate_standard integer NOT NULL DEFAULT 3500,
  ADD COLUMN IF NOT EXISTS rate_premium  integer NOT NULL DEFAULT 4500,
  ADD COLUMN IF NOT EXISTS rate_luxury   integer NOT NULL DEFAULT 6000;
