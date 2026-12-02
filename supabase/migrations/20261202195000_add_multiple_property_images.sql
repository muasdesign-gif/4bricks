ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS image_urls text[] NOT NULL DEFAULT ARRAY[]::text[];

UPDATE public.properties
SET image_urls = ARRAY[image_url]::text[]
WHERE COALESCE(cardinality(image_urls), 0) = 0
  AND image_url IS NOT NULL
  AND btrim(image_url) <> '';
