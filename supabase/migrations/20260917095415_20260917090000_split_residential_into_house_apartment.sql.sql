-- 1. Widen the property_type check constraint to accept the new
--    'house' and 'apartment' values (legacy 'residential' stays valid).
ALTER TABLE properties
  DROP CONSTRAINT IF EXISTS properties_property_type_check;

ALTER TABLE properties
  ADD CONSTRAINT properties_property_type_check
  CHECK (property_type IN ('residential', 'house', 'apartment', 'commercial', 'plot'));

-- 2. One-time data fix: split existing 'residential' rows into
--    'house' vs 'apartment' using keywords in the title.
UPDATE properties
SET property_type = CASE
  WHEN title ILIKE '%apartment%'
    OR title ILIKE '%appartment%'
    OR title ILIKE '%flat%'
    OR title ILIKE '%portion%'
    OR title ILIKE '%floor%'
    OR title ILIKE '%residency%'
    OR title ILIKE '%lounge%'
    OR title ILIKE '%dd%'
    THEN 'apartment'
  WHEN title ILIKE '%house%'
    OR title ILIKE '%double story%'
    OR title ILIKE '%pre-cast%'
    THEN 'house'
  ELSE 'residential'
END
WHERE property_type = 'residential';
