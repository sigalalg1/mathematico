# Identity and parent/child profiles (issues #149, #150)

Scope: primary band only. Middle band and the no-band app are unchanged. No new tables, no new migration, no new network calls.
Everything below degrades to today's behaviour when Supabase is not configured or the user is a guest.

## #149 - what a "user" is

| | Guest | Signed-in parent account |
|---|---|---|
| Identity | none, one local profile on this device | email + password (existing Supabase auth) |
| Name shown | nickname in localStorage | name of the active child profile |
| Email | n/a | shown read-only on /profile: "מחוברים בתור <email>" (already exists, covered by tests) |

Decisions:
- Sign up, sign in, sign out, forgot-password and reset-password pages already exist (`/account`, `/reset-password`, `AuthContext.resetPassword/updatePassword`). Verified, not rebuilt. /profile links to them ("פרטי החשבון והסיסמה").
- The email is read-only everywhere. Changing the email is out of scope (Supabase email-change needs confirmation flows and a redirect URL setup the owner has not done).
- The nickname belongs to the account: signed in, it is the active child's name, stored in the account metadata.
- Email sign-up is for the parent only. A child never has an email or password.
- Admin/testing: no email is hard-coded anywhere. Testers use the existing test-mode panel (token grants), which works per active profile scope.

## #150 - parent account with child profiles

### Data model (client side, in the parent's auth `user_metadata`)

```
user_metadata.children_profiles = { v: 1, children: [{ id, name, grade|null }], removed: [id...] }
user_metadata.children_fox      = { <childId>: FoxState }      // only for children other than "main"
user_metadata.fox_state         = FoxState of the first child ("main")  // unchanged, legacy key
user_metadata.profile_settings  = unchanged (nickname mirrors main child's name, sound, vibration)
```

- `id`: short random lowercase alphanumeric. The first child always has the reserved id `main`.
- `name`: same sanitizer as the nickname (max 20, no markup). Names are unique (case-insensitive) when non-empty. The first child may keep an empty name (shown as "ילד/ה 1").
- `grade`: optional integer, one of the picker grades. Used as the default grade of "האימון שלי" when the child has no remembered choice, and shown in the switcher.
- At most 6 children. At least 1 child always remains.
- `removed` keeps tombstones so a removal on one device is not undone by a stale copy on another (merge = union of children by id, minus tombstones; our own edit wins on a conflict).
- Active child: per device, localStorage `mathematico-active-child:<userId>` (two devices may show different children). Unknown or missing id falls back to the first child.

### Migration: no data loss, no write needed

An existing signed-in account has no `children_profiles`. It is read as one implicit child `main` named from `profile_settings.nickname`. The first child's storage scope is exactly the legacy scope, so its fox state, saved choices and mirrored `fox_state` are used as they are; nothing is copied or moved. The model is persisted the first time the parent adds, renames, or removes a child.

### Per-child scope

| Data | Scoping | Notes |
|---|---|---|
| Name, grade | child record | |
| Fox state (tokens, owned items, look, dance, practice count) | `user:<uid>` for main, `user:<uid>:child:<id>` for others; mirrored to `children_fox` | same merge rules as today |
| Local picks: topics choice, "האימון שלי" level, saved exam list | same child key as the local id (`<uid>` for main, `<uid>:child:<id>` otherwise) | localStorage only |
| Sound / vibration | account-level (shared) | device comfort settings, not child data |
| Practice records, statistics, achievements, gaps report | NOT scoped (see follow-up) | shared by all children of the account |

### Why tracking is not scoped yet (follow-up)

Practice records live in Supabase tables (`user_id` column, RLS `auth.uid() = user_id`) and in local stores keyed only by user id; every page calls `getActivityHistory(user?.id)` and the reset/delete flows and the `delete_my_account` function work by `user_id`. Scoping per child safely needs a `child_id` column plus an updated RLS/migration (run manually by the owner), and the stores must keep working before that migration is run. That cannot be done safely client-side only, so it is documented in GitHub issue #150 as a follow-up: add a nullable `child_id` column to the activity/training tables (null = main child, so existing rows need no backfill), pass the active child id through `startGameSession`/`saveTrainingResult`/`getActivityHistory`, and make "reset statistics" per child.
Until then the achievements and statistics screens show the whole account's practice, and the profile page says so in one calm line.

### UX

On /profile (signed in only), a card "הילדים שלי" above the nickname form:
- A switcher: one chip per child (name, and grade when set), the active one marked (`aria-pressed`). Tapping switches immediately; the header chip, greeting, "השועל שלי" and rewards follow.
- "הוספת ילד/ה": name (+ optional grade) inline form.
- The nickname form edits the active child's name. A grade selector sits next to it.
- "הסרת הילד/ה": confirmation dialog (cancel is the default focus), explains that this child's fox and choices on this account are removed; practice records are unchanged. Disabled when only one child exists.
- Guests see no child card and no change.

### Privacy

- Children have a name/nickname and an optional grade only. No email, no birth date, no photo.
- All children's data lives only under the parent's account metadata (and this device's localStorage); no new service, no new request destination. Deleting the account removes the auth user and so all of it (`delete_my_account` unchanged); the device copies of children's keys are cleared on removal of a child.
- The privacy text (`docs/privacy-todo.md` section 4, and the in-app note under the nickname field) describes a single nickname. It needs a legal-review update to say: the account may hold several children's nicknames and optional grades, stored in the parent's account metadata, used only on screen, removed with the account. The legal text in `src/legal` was NOT edited.

### Not in scope / follow-ups
1. Per-child practice statistics, achievements, gaps report and per-child reset (needs a migration, see above).
2. A parent area with each child's progress.
3. Email change; server-side enforcement of the child limit.
4. Entitlements/licensing stay per account.
