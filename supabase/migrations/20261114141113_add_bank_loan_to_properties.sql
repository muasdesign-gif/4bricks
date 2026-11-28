/*
# Add bank loan availability to properties

1. Modified Tables
- `properties`
  - `bank_loan` (boolean, not null, default false): true when the property is eligible for bank financing.

2. Security
- No policy or grant changes. Existing row level security on `properties` already governs this column.

3. Notes
- Existing rows default to false, so no listing is marked as bank-loan eligible until an admin enables it.
- Adding a column does not remove or change any existing data.
*/

ALTER TABLE properties ADD COLUMN IF NOT EXISTS bank_loan boolean NOT NULL DEFAULT false;
