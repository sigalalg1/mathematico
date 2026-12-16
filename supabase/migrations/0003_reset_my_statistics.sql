-- Self-service statistics reset.
--
-- Run after 0002 in the Supabase SQL editor. Lets a signed-in parent clear the
-- practice statistics (results and achievements) of their own account without
-- deleting the account. training_sessions and game_sessions have no delete
-- policy for students; this SECURITY DEFINER function is the only supported
-- way, and it can only ever act on the caller (auth.uid()).

create or replace function public.reset_my_statistics()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from public.training_sessions where user_id = auth.uid();
  delete from public.game_sessions where user_id = auth.uid();
end
$$;

revoke all on function public.reset_my_statistics() from public;
revoke all on function public.reset_my_statistics() from anon;
grant execute on function public.reset_my_statistics() to authenticated;
