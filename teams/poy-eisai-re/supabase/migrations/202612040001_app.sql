create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 36),
  avatar text not null default 'lime' check (avatar in ('lime','purple','orange','blue','pink','mint'))
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 48),
  owner_id uuid not null references public.profiles,
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''),1,10))
);

create table public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  primary key (group_id,user_id)
);
create index group_members_user on public.group_members(user_id, group_id);

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  organizer_id uuid not null references public.profiles,
  place text not null check (char_length(btrim(place)) between 1 and 80),
  details text not null default '' check (char_length(details) <= 180),
  starts_at timestamptz not null check (isfinite(starts_at)),
  reminder_minutes integer not null default 5 check (reminder_minutes between 1 and 60),
  first_arrival_at timestamptz,
  next_reminder_at timestamptz,
  reminder_sequence integer not null default 0,
  closed_at timestamptz,
  updated_at timestamptz not null default clock_timestamp()
);
create index meetings_group on public.meetings(group_id, starts_at);
create index meetings_due on public.meetings(next_reminder_at) where closed_at is null and next_reminder_at is not null;

create table public.meeting_members (
  meeting_id uuid not null references public.meetings on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  rsvp text not null default 'pending' check (rsvp in ('pending','going','declined')),
  muted boolean not null default false,
  arrived_at timestamptz,
  arrival_position integer check (arrival_position > 0),
  primary key (meeting_id,user_id),
  unique (meeting_id,arrival_position),
  check ((arrived_at is null) = (arrival_position is null)),
  check (arrived_at is null or rsvp = 'going')
);

create table public.push_devices (
  token text primary key check (char_length(token) <= 200),
  user_id uuid not null references public.profiles on delete cascade,
  enabled boolean not null default true
);
create index push_devices_user on public.push_devices (user_id) where enabled;

create table public.reminder_events (
  id bigint generated always as identity primary key,
  meeting_id uuid not null references public.meetings on delete cascade,
  sequence integer not null,
  first_user_id uuid references public.profiles,
  created_at timestamptz not null default clock_timestamp(),
  unique (meeting_id,sequence)
);

create table public.push_deliveries (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.reminder_events on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  token text not null references public.push_devices on delete cascade,
  status text not null default 'pending' check (status in ('pending','sending','done','skipped','failed')),
  attempts integer not null default 0,
  available_at timestamptz not null default clock_timestamp(),
  ticket text,
  receipt_at timestamptz,
  receipt_attempts integer not null default 0,
  unique (event_id,token)
);
create index push_deliveries_ready on public.push_deliveries(available_at,id) where status in ('pending','sending');
create index push_deliveries_receipts on public.push_deliveries(receipt_at) where receipt_at is not null;

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_members enable row level security;
alter table public.push_devices enable row level security;
alter table public.reminder_events enable row level security;
alter table public.push_deliveries enable row level security;

create function public.is_member(p_group uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.group_members where group_id = p_group and user_id = auth.uid()) $$;

create function public.can_see_profile(p_user uuid) returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() = p_user or exists (
    select 1 from public.group_members mine join public.group_members theirs using(group_id)
    where mine.user_id = auth.uid() and theirs.user_id = p_user
  )
$$;

create policy profile_select on public.profiles for select to authenticated using (public.can_see_profile(id));
create policy group_select on public.groups for select to authenticated using (public.is_member(id));
create policy group_member_select on public.group_members for select to authenticated using (public.is_member(group_id));
create policy meeting_select on public.meetings for select to authenticated using (public.is_member(group_id));
create policy meeting_member_select on public.meeting_members for select to authenticated using (
  exists (select 1 from public.meetings where id = meeting_id)
);

revoke all on public.profiles, public.groups, public.group_members, public.meetings, public.meeting_members,
  public.push_devices, public.reminder_events, public.push_deliveries from anon, authenticated;
grant select on public.profiles, public.groups, public.group_members, public.meetings, public.meeting_members to authenticated;

create function public.create_profile_on_signup() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id,name)
  values(new.id, coalesce(nullif(left(btrim(new.raw_user_meta_data->>'name'), 36), ''), 'Νέο μέλος'));
  return new;
end $$;

create trigger create_profile after insert on auth.users for each row execute function public.create_profile_on_signup();

create function public.save_profile(p_name text, p_avatar text) returns void language sql security definer set search_path = ''
as $$ update public.profiles set name = btrim(p_name), avatar = p_avatar where id = auth.uid() $$;

create function public.create_group(p_name text) returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_group uuid;
begin
  insert into public.groups(name,owner_id) values(btrim(p_name), auth.uid()) returning id into new_group;
  insert into public.group_members values(new_group, auth.uid());
  return new_group;
end $$;

create function public.join_group(p_code text) returns uuid language plpgsql security definer set search_path = ''
as $$
declare target uuid;
begin
  select id into target from public.groups where invite_code = upper(btrim(p_code));
  if target is null then raise exception 'invite_invalid'; end if;
  insert into public.group_members values(target, auth.uid()) on conflict do nothing;
  return target;
end $$;

create function public.create_meeting(p_group uuid,p_place text,p_details text,p_starts_at timestamptz,p_minutes integer)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare target uuid;
begin
  if not public.is_member(p_group) then raise exception 'group_required'; end if;
  if p_starts_at <= clock_timestamp() then raise exception 'date_in_past'; end if;
  insert into public.meetings(group_id,organizer_id,place,details,starts_at,reminder_minutes)
    values(p_group,auth.uid(),btrim(p_place),btrim(p_details),p_starts_at,p_minutes) returning id into target;
  insert into public.meeting_members(meeting_id,user_id,rsvp)
    select target,user_id,case when user_id = auth.uid() then 'going' else 'pending' end
    from public.group_members where group_id = p_group;
  return target;
end $$;

create function public.lock_meeting(p_meeting uuid) returns public.meetings
language plpgsql security definer set search_path = ''
as $$
declare target public.meetings;
begin
  select * into target from public.meetings where id = p_meeting and public.is_member(group_id) for update;
  if not found then raise exception 'meeting_missing'; end if;
  return target;
end $$;

create function public.touch_or_close(p_meeting uuid) returns void language sql security definer set search_path = ''
as $$
  update public.meetings set updated_at = clock_timestamp(),
    closed_at = case when first_arrival_at is not null and not exists (
      select 1 from public.meeting_members where meeting_id = p_meeting and rsvp = 'going' and arrived_at is null
    ) then clock_timestamp() end
  where id = p_meeting and closed_at is null;
  update public.meetings set next_reminder_at = null where id = p_meeting and closed_at is not null;
$$;

create function public.set_rsvp(p_meeting uuid,p_rsvp text) returns void language plpgsql security definer set search_path = ''
as $$
declare target public.meetings := public.lock_meeting(p_meeting);
begin
  if target.closed_at is not null then raise exception 'meeting_closed'; end if;
  if p_rsvp is null or p_rsvp not in ('going','declined') then raise exception 'invalid_rsvp'; end if;
  insert into public.meeting_members(meeting_id,user_id,rsvp) values(p_meeting,auth.uid(),p_rsvp)
  on conflict (meeting_id,user_id) do update set rsvp = excluded.rsvp
  where public.meeting_members.arrived_at is null;
  perform public.touch_or_close(p_meeting);
end $$;

create function public.set_mute(p_meeting uuid,p_muted boolean) returns void language plpgsql security definer set search_path = ''
as $$
declare target public.meetings := public.lock_meeting(p_meeting);
begin
  if target.closed_at is not null then raise exception 'meeting_closed'; end if;
  insert into public.meeting_members(meeting_id,user_id,muted) values(p_meeting,auth.uid(),p_muted)
  on conflict (meeting_id,user_id) do update set muted = excluded.muted;
end $$;

create function public.set_interval(p_meeting uuid,p_minutes integer) returns void language plpgsql security definer set search_path = ''
as $$
declare target public.meetings := public.lock_meeting(p_meeting);
begin
  if target.organizer_id <> auth.uid() then raise exception 'organizer_required'; end if;
  if target.closed_at is not null or target.first_arrival_at is not null or target.starts_at <= clock_timestamp() then
    raise exception 'interval_locked';
  end if;
  update public.meetings set reminder_minutes = p_minutes, updated_at = clock_timestamp() where id = p_meeting;
end $$;

create function public.close_meeting(p_meeting uuid) returns void language plpgsql security definer set search_path = ''
as $$
declare target public.meetings := public.lock_meeting(p_meeting);
begin
  if target.organizer_id <> auth.uid() then raise exception 'organizer_required'; end if;
  update public.meetings set closed_at = clock_timestamp(), next_reminder_at = null, updated_at = clock_timestamp()
  where id = p_meeting and closed_at is null;
end $$;

create function public.add_reminder(p_meeting uuid,p_sequence integer,p_first_user uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare new_event bigint;
begin
  insert into public.reminder_events(meeting_id,sequence,first_user_id)
  values(p_meeting,p_sequence,p_first_user) on conflict do nothing returning id into new_event;
  if new_event is null then return; end if;
  insert into public.push_deliveries(event_id,user_id,token)
    select new_event, d.user_id, d.token from public.meeting_members m join public.push_devices d using(user_id)
    where m.meeting_id = p_meeting and m.rsvp = 'going' and m.arrived_at is null and not m.muted and d.enabled;
end $$;

create function public.mark_arrival(p_meeting uuid) returns public.meeting_members language plpgsql security definer set search_path = ''
as $$
declare
  target public.meetings := public.lock_meeting(p_meeting);
  entry public.meeting_members;
  arrival_time timestamptz;
  next_time timestamptz;
begin
  select * into entry from public.meeting_members where meeting_id = p_meeting and user_id = auth.uid();
  if entry.arrived_at is not null then return entry; end if;
  if target.closed_at is not null then raise exception 'meeting_closed'; end if;
  if entry.rsvp is distinct from 'going' then raise exception 'rsvp_required'; end if;
  arrival_time := clock_timestamp();
  update public.meeting_members set arrived_at = arrival_time, arrival_position = (
    select coalesce(max(arrival_position), 0) + 1 from public.meeting_members where meeting_id = p_meeting
  ) where meeting_id = p_meeting and user_id = auth.uid() returning * into entry;
  if target.first_arrival_at is null then
    next_time := arrival_time + make_interval(mins => target.reminder_minutes);
    update public.meetings set first_arrival_at = arrival_time,
      next_reminder_at = case when next_time < target.starts_at + interval '2 hours' then next_time end
    where id = p_meeting;
    if arrival_time < target.starts_at + interval '2 hours' then
      perform public.add_reminder(p_meeting,0,auth.uid());
    end if;
  end if;
  perform public.touch_or_close(p_meeting);
  return entry;
end $$;

create function public.register_push(p_token text) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or p_token !~ '^(ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]+\]$' then
    raise exception 'invalid_push_token';
  end if;
  insert into public.push_devices(token,user_id) values(p_token,auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, enabled = true;
end $$;

create function public.disable_push(p_token text) returns void language sql security definer set search_path = ''
as $$ update public.push_devices set enabled = false where token = p_token and user_id = auth.uid() $$;

create function public.prepare_reminders() returns void language plpgsql security definer set search_path = ''
as $$
declare
  target public.meetings;
  tick timestamptz := clock_timestamp();
  elapsed_ms numeric;
  due_sequence integer;
  next_time timestamptz;
begin
  for target in select * from public.meetings where closed_at is null and next_reminder_at <= tick
    order by next_reminder_at limit 200 for update skip locked
  loop
    if tick >= target.starts_at + interval '2 hours' then
      update public.meetings set next_reminder_at = null where id = target.id;
      continue;
    end if;
    elapsed_ms := extract(epoch from (tick - target.first_arrival_at));
    due_sequence := greatest(target.reminder_sequence + 1, floor(elapsed_ms / (target.reminder_minutes * 60))::integer);
    perform public.add_reminder(target.id,due_sequence,null);
    next_time := target.first_arrival_at + make_interval(mins => (due_sequence + 1) * target.reminder_minutes);
    update public.meetings set reminder_sequence = due_sequence,
      next_reminder_at = case when next_time < target.starts_at + interval '2 hours' then next_time end
    where id = target.id;
  end loop;
end $$;

create function public.claim_pushes(p_limit integer default 50) returns table(delivery_id bigint, attempt integer)
language sql security definer set search_path = ''
as $$
  update public.push_deliveries d set status = 'sending', attempts = attempts + 1,
    available_at = clock_timestamp() + interval '80 seconds'
  where id in (
    select id from public.push_deliveries
    where status in ('pending','sending') and available_at <= clock_timestamp()
    order by id limit greatest(1, least(p_limit, 100)) for update skip locked
  ) returning d.id, d.attempts
$$;

create function public.push_payload(p_id bigint,p_attempt integer)
returns table(token text, meeting_id uuid, place text, first_name text, sequence integer)
language sql security definer set search_path = ''
as $$
  select d.token,m.id,m.place,p.name,e.sequence
  from public.push_deliveries d join public.reminder_events e on e.id = d.event_id
  join public.meetings m on m.id = e.meeting_id
  join public.meeting_members mm on mm.meeting_id = m.id and mm.user_id = d.user_id
  join public.push_devices pd on pd.token = d.token and pd.user_id = d.user_id
  join public.group_members gm on gm.group_id = m.group_id and gm.user_id = d.user_id
  left join public.profiles p on p.id = e.first_user_id
  where d.id = p_id and d.attempts = p_attempt and d.status = 'sending' and pd.enabled
    and m.closed_at is null and clock_timestamp() < m.starts_at + interval '2 hours'
    and clock_timestamp() < e.created_at + make_interval(mins => m.reminder_minutes)
    and mm.rsvp = 'going' and not mm.muted and mm.arrived_at is null
$$;

create function public.finish_push(p_id bigint,p_attempt integer,p_result text,p_ticket text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare device text;
declare recipient uuid;
begin
  update public.push_deliveries set
    status = case when p_result = 'retry' and attempts < 3 then 'pending'
                  when p_result = 'sent' then 'done'
                  when p_result = 'skip' then 'skipped' else 'failed' end,
    available_at = clock_timestamp() + make_interval(secs => attempts * 15),
    ticket = p_ticket,
    receipt_at = case when p_ticket is not null then clock_timestamp() + interval '15 minutes' end
  where id = p_id and attempts = p_attempt and status = 'sending' returning token,user_id into device,recipient;
  if found and p_result = 'unregistered' then
    update public.push_devices set enabled = false where token = device and user_id = recipient;
  end if;
end $$;

create function public.claim_receipts() returns table(delivery_id bigint, expo_ticket text)
language sql security definer set search_path = ''
as $$
  update public.push_deliveries d set receipt_at = clock_timestamp() + interval '10 minutes',
    receipt_attempts = receipt_attempts + 1
  where id in (
    select id from public.push_deliveries where receipt_at <= clock_timestamp() and receipt_attempts < 6
    order by receipt_at limit 100 for update skip locked
  ) returning d.id,d.ticket
$$;

create function public.finish_receipt(p_id bigint,p_unregistered boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare device text;
declare recipient uuid;
begin
  update public.push_deliveries set receipt_at = null where id = p_id returning token,user_id into device,recipient;
  if found and p_unregistered then
    update public.push_devices set enabled = false where token = device and user_id = recipient;
  end if;
end $$;

revoke execute on function public.create_profile_on_signup(), public.lock_meeting(uuid), public.touch_or_close(uuid),
  public.add_reminder(uuid,integer,uuid), public.prepare_reminders(), public.claim_pushes(integer),
  public.push_payload(bigint,integer), public.finish_push(bigint,integer,text,text), public.claim_receipts(),
  public.finish_receipt(bigint,boolean) from public, anon, authenticated;
grant execute on function public.prepare_reminders(), public.claim_pushes(integer),
  public.push_payload(bigint,integer), public.finish_push(bigint,integer,text,text), public.claim_receipts(),
  public.finish_receipt(bigint,boolean) to service_role;
revoke execute on function public.is_member(uuid), public.can_see_profile(uuid), public.save_profile(text,text),
  public.create_group(text), public.join_group(text), public.create_meeting(uuid,text,text,timestamptz,integer),
  public.set_rsvp(uuid,text), public.set_mute(uuid,boolean), public.set_interval(uuid,integer), public.close_meeting(uuid),
  public.mark_arrival(uuid), public.register_push(text), public.disable_push(text) from public, anon;
grant execute on function public.is_member(uuid), public.can_see_profile(uuid), public.save_profile(text,text),
  public.create_group(text), public.join_group(text), public.create_meeting(uuid,text,text,timestamptz,integer),
  public.set_rsvp(uuid,text), public.set_mute(uuid,boolean), public.set_interval(uuid,integer), public.close_meeting(uuid),
  public.mark_arrival(uuid), public.register_push(text), public.disable_push(text) to authenticated;

alter publication supabase_realtime add table public.meetings, public.meeting_members, public.group_members, public.profiles;
