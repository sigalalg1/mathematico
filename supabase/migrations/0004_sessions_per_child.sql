-- Achievements per child (#200).
--
-- A parent account can hold several child profiles (user_metadata, see src/profile/childProfiles.ts). Sessions and training
-- results now record which child played them, so /activity, records and "continue" show the active child's own history.
--
-- child_id is NULL for the first child (the account's original profile, "main"), so every existing row keeps belonging to it
-- and nothing has to be backfilled. Other children write their own id. Additive and safe to run more than once; the
-- existing row-level security policies (by user_id) are unchanged.

alter table public.game_sessions add column if not exists child_id text;
alter table public.training_sessions add column if not exists child_id text;

create index if not exists game_sessions_user_child_idx
  on public.game_sessions (user_id, child_id, started_at desc);
create index if not exists training_sessions_user_child_idx
  on public.training_sessions (user_id, child_id, completed_at desc);
