-- Self-service account deletion.
--
-- Run after 0001 in the Supabase SQL editor. Lets a signed-in user permanently
-- delete their own account. game_sessions and training_sessions reference
-- auth.users with "on delete cascade", so all of the user's practice records
-- are removed with the account. Neither table has a delete policy for
-- students; this SECURITY DEFINER function is the only supported way, and it
-- can only ever act on the caller (auth.uid()).

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end
$$;

revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;
