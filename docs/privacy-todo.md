# Privacy: what the owner must complete

The Privacy Policy (`/privacy`) and Terms of Use (`/terms`) are a draft written to match what the app really does. They have not been reviewed by a lawyer, and every page shows a "draft, pending legal review" note. Remove that note (key `legal.draftNote` in `src/i18n/locales/*/fragments/legal.json`) only after legal review.

## 1. Placeholders to fill (Hebrew and English)

Search for `[נא להשלים:` and `[Please complete:` in `src/i18n/locales/he/fragments/legal.json` and `src/i18n/locales/en/fragments/legal.json`.

| Placeholder | Where |
| --- | --- |
| Data controller name (שם בעל המאגר) | Privacy "Who we are"; Terms "About the service" |
| Contact email for privacy requests | Privacy "Who we are" and "Questions and requests"; Terms "Changes and governing law" |
| Server region (אזור השרת) | Privacy "Where data is stored" (check the region of the Supabase project) |
| Governing law and jurisdiction | Terms "Changes and governing law" |

Also check, with a lawyer: whether a data-processing agreement with Supabase is needed, whether the database must be registered, and the age/consent rules for each country the app is published in. Facts stated in the draft that should be re-verified before publishing: no ads, no third-party trackers, no selling of data, data stored in Supabase, deletion available in-app.

Note: the app currently stores an email address and a password (no separate username), plus practice records. The draft says exactly that.

## 2. Run the new migration in Supabase

In the Supabase SQL editor, run `supabase/migrations/0002_delete_account.sql` (after `schema.sql` and `0001_training_sessions.sql`). It creates `public.delete_my_account()`, which deletes the calling user from `auth.users`; `game_sessions` and `training_sessions` are removed by `on delete cascade`. Until it runs, the in-app "Delete my account" button shows an error and deletes nothing.

If the licensing work also adds a migration numbered `0002`, rename one of them so the numbers stay in order.

## 3. Parental consent

Sign-up requires a checkbox (parent/guardian, or use with their permission, plus agreement to the Terms and Privacy Policy). The agreed version and time are saved in the user's metadata (`consent_version`, `consent_at`). `CONSENT_VERSION` is in `src/legal/consent.ts`; bump it when the legal text changes. The checkbox is a self-declaration, not verified parental consent; ask a lawyer whether that is enough for the target markets (for example COPPA applies to children under 13 in the US).
