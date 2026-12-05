UPDATE public.properties
SET property_type = 'House'
WHERE lower(property_type) IN ('apartment', 'residential')
  AND (
    COALESCE(title, '') ~* '(^|[^[:alnum:]])(house|houses|bungalow|bungalows|villa|villas|farm[ -]?house)([^[:alnum:]]|$)'
    OR COALESCE(title, '') ~* '(^|[^[:alnum:]])(double[ -]story|double[ -]storey|pre[ -]?cast)([^[:alnum:]]|$)'
  )
  AND COALESCE(title, '') !~* 'power[[:space:]]+house';
