/*
# Extend editable About and Contact settings

1. New columns on `site_settings`
- `about_paragraph_1` and `about_paragraph_2` control the two About paragraphs on the CEO page.
- `contact_intro` controls the introductory text on the Contact page.
- `contact_phone` controls the phone number shown on Contact, Footer, and CEO contact links.
- `contact_email` controls the email shown on Contact and Footer.
- `whatsapp_number` controls WhatsApp contact links and displayed WhatsApp text.
- `office_hours_weekdays` and `office_hours_sunday` control the two office-hours lines.

2. Security
- Existing site_settings RLS remains enabled.
- Existing public read and authenticated admin write policies remain unchanged.
- The office address is intentionally not included and remains fixed in the public pages.

3. Important notes
- Existing visible text is used as the default for every new field.
- This migration only adds fields and does not remove or rename any existing data.
*/

ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS about_paragraph_1 text NOT NULL DEFAULT 'Based in Karachi, he specializes in residential, commercial, and plot properties across North Nazimabad and surrounding areas. His deep market knowledge and client-first approach have made him one of Karachi''s most trusted real estate professionals.',
  ADD COLUMN IF NOT EXISTS about_paragraph_2 text NOT NULL DEFAULT 'Under his leadership, 4 Bricks Marketing has grown into Karachi''s premier real estate platform connecting thousands of buyers, sellers, and renters with verified property listings.',
  ADD COLUMN IF NOT EXISTS contact_intro text NOT NULL DEFAULT 'Our expert team is ready to help you with all your real estate needs across Pakistan.',
  ADD COLUMN IF NOT EXISTS contact_phone text NOT NULL DEFAULT '+92 344 133 4472',
  ADD COLUMN IF NOT EXISTS contact_email text NOT NULL DEFAULT 'info@4bricksmarketing.com',
  ADD COLUMN IF NOT EXISTS whatsapp_number text NOT NULL DEFAULT '923441334472',
  ADD COLUMN IF NOT EXISTS office_hours_weekdays text NOT NULL DEFAULT 'Mon – Sat: 9am – 7pm',
  ADD COLUMN IF NOT EXISTS office_hours_sunday text NOT NULL DEFAULT 'Sun: 10am – 4pm';
