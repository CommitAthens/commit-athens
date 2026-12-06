import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const container = `poueisaire-test-${process.pid}`;
const people = [1, 2, 3].map((n) => `12345678-0000-4000-8000-00000000000${n}`);
const group = '00000000-0000-4000-9000-000000000001';
const meeting = '00000000-0000-4000-9000-000000000002';

function docker(args, input = '') {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let output = '';
    let errors = '';
    child.stdout.on('data', (data) => { output += data; });
    child.stderr.on('data', (data) => { errors += data; });
    child.stdin.on('error', () => {});
    child.on('error', reject);
    child.on('close', (status) => status === 0 ? resolve(output.trim()) : reject(new Error(errors)));
    child.stdin.end(input);
  });
}
const sql = (input) => docker(['exec', '-i', container, 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres'], input);
const arrive = (person) => sql(`
  set role authenticated;
  set request.jwt.claim.sub = '${person}';
  select arrival_position || '|' || arrived_at from public.mark_arrival('${meeting}');
`);

let started = false;
try {
  await docker(['run', '-d', '--rm', '--name', container, '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', 'postgres:17-alpine']);
  started = true;
  for (let attempt = 0; ; attempt++) {
    try { await sql('select 1;'); break; }
    catch (error) {
      if (attempt === 30) throw error;
      await delay(500);
    }
  }
  await sql(`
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
  await sql(await readFile(new URL('../supabase/migrations/202612040001_app.sql', import.meta.url), 'utf8'));
  await sql(`
    insert into auth.users(id) values ${people.map((id) => `('${id}')`).join(',')};
    insert into public.groups(id,name,owner_id) values('${group}','Παρέα','${people[0]}');
    insert into public.group_members select '${group}', id from auth.users;
    insert into public.meetings(id,group_id,organizer_id,place,starts_at)
    values('${meeting}','${group}','${people[0]}','Μοναστηράκι',now() + interval '10 minutes');
    insert into public.meeting_members(meeting_id,user_id,rsvp) select '${meeting}', id, 'going' from auth.users;
  `);
  const blocker = sql(`
    begin;
    select id from public.meetings where id = '${meeting}' for update;
    select pg_sleep(2);
    commit;
  `);
  await delay(350);
  const clients = Promise.all([arrive(people[0]), arrive(people[1]), arrive(people[0])]);
  await delay(600);
  assert.equal(await sql("select count(*) from pg_stat_activity where wait_event_type = 'Lock' and query like '%public.mark_arrival%';"), '3');

  const [first, second, duplicate] = await clients;
  await blocker;
  assert.equal(first, duplicate);
  assert.deepEqual(new Set([first.split('|')[0], second.split('|')[0]]), new Set(['1', '2']));
  assert.equal(await sql('select count(*) from public.reminder_events where sequence = 0;'), '1');
  assert.equal(await sql('select string_agg(arrival_position::text, \',\' order by arrived_at,arrival_position) from public.meeting_members;'), '1,2');
  assert.ok((await arrive(people[2])).startsWith('3|'));
  assert.equal(await sql('select count(*) from public.meetings where closed_at is not null and next_reminder_at is null;'), '1');
  console.log('Επιτυχία: τρία ταυτόχρονα αιτήματα, δύο ξεχωριστές αφίξεις, μία σειρά υπενθυμίσεων και αυτόματη λήξη.');
} finally {
  if (started) await docker(['stop', container]);
}
