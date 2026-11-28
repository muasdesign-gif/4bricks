# Project memory

## Product intent & audience

- App includes an authentication system with role-based hierarchy: CEO (primary admin) and staff accounts.
- First-time setup flow: app detects empty user database and shows a "First-Time Setup" page to create the initial CEO account.
- After CEO account creation, the CEO can create staff accounts from within the app.
- User communicates in Roman Urdu/Hindi; assistant responses should match this language.

## Brand personality & voice

- Bilingual context: user writes in Roman Urdu/Hindi; assistant responds in the same style (Roman Urdu mixed with English technical terms).

## Visual design & UX direction

- Auth flow has at least two pages/states: "First-Time Setup" (CEO registration) and "Login".
- Setup form fields: full name, email, password (min 8 characters).
- App conditionally routes between setup and login based on whether any account exists in the database.

## Decisions, constraints & rationale

- No pre-seeded login credentials; CEO account is self-created on first run.
- Password minimum length: 8 characters.
- Staff accounts are created by CEO from inside the authenticated app, not via public registration.

## Open questions & assumptions

- Database backend type is not confirmed (could be Supabase, localStorage, or other) — needs verification.
- Whether additional roles beyond CEO/staff exist is unknown.
- Password complexity rules beyond min length are unconfirmed.