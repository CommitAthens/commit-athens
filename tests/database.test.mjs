import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const people = ['Μιχάλης', 'Ελένη', 'Νίκος', 'Άλλος'].map((name, index) => ({
  id: `00000000-0000-4000-8000-00000000000${index + 1}`,
  name,
  token: `ExponentPushToken[test_${index + 1}]`,
}));
const [michalis, eleni, nikos, outsider] = people;
const migration = await readFile(new URL('../supabase/migrations/202612040001_app.sql', import.meta.url), 'utf8');

test('Τρία προφίλ, πρόσβαση, αφίξεις, λήξη και προσωπικές υπενθυμίσεις', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create publication supabase_realtime;
  `);
  await db.exec(migration);
  await db.exec(await readFile(new URL('../supabase/migrations/202612040003_dashboard.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/202612040004_faster_reminder_default.sql', import.meta.url), 'utf8'));
  const { rows } = await db.query("select column_default from information_schema.columns where table_schema = 'public' and table_name = 'meetings' and column_name = 'reminder_minutes'");
  assert.equal(rows[0].column_default, '1');
  await db.exec(`
    create schema vault;
    create table vault.decrypted_secrets(name text, decrypted_secret text);
    insert into vault.decrypted_secrets values
      ('push_worker_secret','fixture'), ('push_worker_url','https://worker.example');
    create schema net;
    create table net.requests(url text, headers jsonb, body jsonb, timeout_milliseconds int);
    create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint
    language sql as $$
      insert into net.requests values($1,$3,$2,$4);
      select 1::bigint;
    $$;
    create schema cron;
    create table cron.job(name text, schedule text, command text);
    create function cron.schedule(name text, schedule text, command text) returns bigint language sql as $$
      insert into cron.job values($1,$2,$3);
      select 1::bigint;
    $$;
  `);
  const scheduler = await readFile(new URL('../supabase/migrations/202612040002_push_schedule.sql', import.meta.url), 'utf8');
  await db.exec(scheduler.replace(/^create extension .*;$/gm, ''));
  const query = async (sql, params = []) => (await db.query(sql, params)).rows;
  const as = async (person, sql, params = []) => {
    await db.exec('set role authenticated');
    await query("select set_config('request.jwt.claim.sub', $1, false)", [person.id]);
    try { return await query(sql, params); } finally { await db.exec('reset role'); }
  };
  const worker = async (sql, params = []) => {
    await db.exec('set role service_role');
    try { return await query(sql, params); } finally { await db.exec('reset role'); }
  };
  for (const person of people) {
    await query('insert into auth.users values($1, jsonb_build_object(\'name\',$2::text))', [person.id, person.name]);
    await as(person, 'select public.register_push($1)', [person.token]);
  }
  const [{ id: group }] = await as(michalis, 'select public.create_group($1) as id', ['Οι Αργοπορημένοι']);
  const [{ invite_code: invite }] = await as(michalis, 'select invite_code from public.groups');
  assert.deepEqual(await as(outsider, 'select * from public.groups'), []);
  await assert.rejects(() => as(outsider, 'select public.join_group($1)', ['INVALID']), /invite_invalid/);
  await as(eleni, 'select public.join_group($1)', [invite.toLowerCase()]);
  await as(eleni, 'select public.join_group($1)', [invite]);
  await as(nikos, 'select public.join_group($1)', [invite]);
  assert.equal((await as(michalis, 'select * from public.group_members')).length, 3);
  assert.equal((await as(outsider, 'select * from public.profiles')).length, 1);
  await assert.rejects(() => as(outsider, 'select * from public.push_devices'), /permission denied/);

  const newMeeting = async () => {
    const [{ id }] = await as(michalis,
      "select public.create_meeting($1, 'Μοναστηράκι', 'Έξοδος μετρό', now() + interval '10 minutes', 5) as id", [group]);
    return id;
  };
  const rsvp = (person, id, response) => as(person, 'select public.set_rsvp($1,$2)', [id, response]);
  const arrival = async (person, id) => (await as(person, 'select * from public.mark_arrival($1)', [id]))[0];
  const claim = () => worker('select * from public.claim_pushes()');
  const recipient = async ({ delivery_id, attempt }) =>
    (await worker('select token from public.push_payload($1,$2)', [delivery_id, attempt]))[0]?.token;
  const finish = ({ delivery_id, attempt }, outcome) =>
    worker('select public.finish_push($1,$2,$3)', [delivery_id, attempt, outcome]);
  const advance = (id, offset) => query(
    `update public.meetings set first_arrival_at = clock_timestamp() - ($2::int * interval '1 minute'),
      next_reminder_at = clock_timestamp() - interval '1 millisecond' where id = $1`, [id, offset]);

  const meeting = await newMeeting();
  await assert.rejects(() => arrival(outsider, meeting), /meeting_missing/);
  assert.deepEqual(await as(outsider, 'select * from public.meetings'), []);
  assert.deepEqual(await as(outsider, 'select * from public.meeting_members'), []);
  const [{ snapshot }] = await as(outsider, 'select public.dashboard() as snapshot');
  assert.deepEqual(snapshot.meetings, []);
  assert.deepEqual(snapshot.entries, []);
  await assert.rejects(() => as(eleni, "update public.meeting_members set arrived_at = now()"), /permission denied/);
  await assert.rejects(() => arrival(eleni, meeting), /rsvp_required/);
  await assert.rejects(() => as(nikos, 'select public.set_interval($1,7)', [meeting]), /organizer_required/);
  await as(michalis, 'select public.set_interval($1,6)', [meeting]);
  await as(michalis, 'select public.set_interval($1,1)', [meeting]);
  await rsvp(eleni, meeting, 'going');
  await rsvp(nikos, meeting, 'going');

  const first = await arrival(michalis, meeting);
  assert.deepEqual(await query('select schedule, command from cron.job'), [
    { schedule: '15 seconds', command: 'select internal.wake_push_worker()' },
  ]);
  assert.deepEqual(await query("select url, headers->>'x-worker-secret' as secret from net.requests"), [
    { url: 'https://worker.example', secret: 'fixture' },
  ]);
  assert.equal(first.arrival_position, 1);
  const [{ starts_at: scheduled, first_arrival_at: recorded, next_reminder_at: next }] =
    await query('select starts_at, first_arrival_at, next_reminder_at from public.meetings where id = $1', [meeting]);
  assert.ok(first.arrived_at < scheduled);
  assert.equal(next.getTime() - recorded.getTime(), 60_000);
  assert.deepEqual(await arrival(michalis, meeting), first);
  assert.equal((await query('select count(*)::int as count from net.requests'))[0].count, 1);
  await assert.rejects(() => as(michalis, 'select public.set_interval($1,7)', [meeting]), /interval_locked/);

  const immediate = await claim();
  assert.equal(immediate.length, 2);
  assert.deepEqual(await claim(), []);
  const immediateTokens = await Promise.all(immediate.map(recipient));
  assert.deepEqual(new Set(immediateTokens), new Set([eleni.token, nikos.token]));
  const second = await arrival(eleni, meeting);
  assert.equal(second.arrival_position, 2);
  assert.deepEqual(await arrival(eleni, meeting), second);
  for (const [index, delivery] of immediate.entries()) {
    assert.equal(await recipient(delivery), immediateTokens[index] === nikos.token ? nikos.token : undefined);
    await finish(delivery, immediateTokens[index] === nikos.token ? 'sent' : 'skip');
  }

  await advance(meeting, 1);
  await worker('select public.prepare_reminders()');
  await worker('select public.prepare_reminders()');
  const reminders = await claim();
  assert.equal(reminders.length, 1);
  assert.equal(await recipient(reminders[0]), nikos.token);
  const [{ sequence }] = await query('select max(sequence)::int as sequence from public.reminder_events where meeting_id = $1', [meeting]);
  assert.equal(sequence, 1);
  await as(nikos, 'select public.set_mute($1,true)', [meeting]);
  assert.equal(await recipient(reminders[0]), undefined);
  await finish(reminders[0], 'skip');

  await as(nikos, 'select public.set_mute($1,false)', [meeting]);
  await advance(meeting, 2);
  await worker('select public.prepare_reminders()');
  const thirdReminder = (await claim())[0];
  assert.equal(await recipient(thirdReminder), nikos.token);
  await assert.rejects(() => as(eleni, 'select public.close_meeting($1)', [meeting]), /organizer_required/);
  await as(michalis, 'select public.close_meeting($1)', [meeting]);
  assert.equal(await recipient(thirdReminder), undefined);
  await finish(thirdReminder, 'skip');
  await as(michalis, 'select public.close_meeting($1)', [meeting]);
  assert.deepEqual(await arrival(eleni, meeting), second);
  await assert.rejects(() => arrival(nikos, meeting), /meeting_closed/);
  const finalEntries = await as(nikos, 'select * from public.meeting_members where meeting_id = $1 order by arrival_position', [meeting]);
  assert.deepEqual(finalEntries.map((entry) => entry.arrival_position), [1, 2, null]);

  const automatic = await newMeeting();
  await rsvp(eleni, automatic, 'going');
  await rsvp(nikos, automatic, 'going');
  await arrival(michalis, automatic);
  const queued = await claim();
  await rsvp(nikos, automatic, 'declined');
  assert.deepEqual((await Promise.all(queued.map(recipient))).filter(Boolean), [eleni.token]);
  for (const delivery of queued) await finish(delivery, 'skip');
  await as(eleni, 'select public.disable_push($1)', [eleni.token]);
  await advance(automatic, 5);
  await worker('select public.prepare_reminders()');
  assert.deepEqual(await claim(), []);
  await arrival(eleni, automatic);
  const [{ closed_at: closed, next_reminder_at: stopped }] =
    await query('select closed_at,next_reminder_at from public.meetings where id = $1', [automatic]);
  assert.ok(closed);
  assert.equal(stopped, null);

  const cutoff = await newMeeting();
  await rsvp(nikos, cutoff, 'going');
  await arrival(michalis, cutoff);
  const late = (await claim())[0];
  await query("update public.meetings set starts_at = now() - interval '2 hours 1 second', next_reminder_at = now() where id = $1", [cutoff]);
  assert.equal(await recipient(late), undefined);
  await worker('select public.prepare_reminders()');
  const [{ closed_at, next_reminder_at }] = await query('select closed_at,next_reminder_at from public.meetings where id = $1', [cutoff]);
  assert.equal(closed_at, null);
  assert.equal(next_reminder_at, null);
  assert.equal((await arrival(nikos, cutoff)).arrival_position, 2);
});
