create function public.dashboard() returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'profiles', coalesce((select jsonb_agg(p) from public.profiles p), '[]'::jsonb),
    'groups', coalesce((select jsonb_agg(g order by g.name) from public.groups g), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(gm) from public.group_members gm), '[]'::jsonb),
    'meetings', coalesce((
      select jsonb_agg(to_jsonb(m) - array['next_reminder_at','reminder_sequence','updated_at'] order by m.starts_at)
      from public.meetings m
    ), '[]'::jsonb),
    'entries', coalesce((select jsonb_agg(mm) from public.meeting_members mm), '[]'::jsonb)
  )
$$;
revoke execute on function public.dashboard() from public, anon;
grant execute on function public.dashboard() to authenticated;
