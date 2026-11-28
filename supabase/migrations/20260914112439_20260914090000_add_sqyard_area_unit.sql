/*
# Allow Square Yard as a property area unit

1. Modified Tables
- `properties`
- Updates the existing `properties_area_unit_check` validation rule to accept the new `sqyard` value alongside `sqft`, `marla`, and `kanal`.

2. Data Safety
- No rows, columns, or existing values are deleted or changed.
- Existing area units remain valid.

3. Security
- No RLS policies or permissions are changed.

4. Notes
- This change enables the admin Add Property and Edit Property forms to save properties measured in Square Yards.
*/

ALTER TABLE properties
  DROP CONSTRAINT IF EXISTS properties_area_unit_check;

ALTER TABLE properties
  ADD CONSTRAINT properties_area_unit_check
  CHECK (area_unit IN ('sqft', 'marla', 'kanal', 'sqyard'));
