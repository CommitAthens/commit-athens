import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_PUBLISHABLE_KEY;
assert.ok(url && key, 'Ρύθμισε SUPABASE_TEST_URL και SUPABASE_TEST_PUBLISHABLE_KEY για ξεχωριστό έργο δοκιμών.');

const stamp = randomUUID().slice(0, 10);
const accounts = ['Μιχάλης', 'Ελένη', 'Νίκος'].map((name, index) => ({
  client: createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }),
  email: `pou-eisai-${stamp}-${index}@example.com`,
  password: randomUUID(),
  name,
}));
const [a, b, c] = accounts;

function checked({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

async function live(client, id) {
  let signal;
  const notified = new Promise((resolve) => { signal = resolve; });
  let timer;
  const channel = client.channel(`check:${id}`).on('postgres_changes', {
    event: 'UPDATE', schema: 'public', table: 'meetings', filter: `id=eq.${id}`,
  }, (event) => {
    if (event.new.first_arrival_at) signal(event.new);
  });
  await new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('Χρονικό όριο σύνδεσης Realtime')), 15000);
    channel.subscribe((status, error) => {
      if (status === 'SUBSCRIBED') resolve();
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(error ?? new Error(status));
    });
  }).finally(() => clearTimeout(timer));
  return { notified, channel };
}

try {
  for (const account of accounts) {
    const { user, session } = checked(await account.client.auth.signUp({
      email: account.email, password: account.password, options: { data: { name: account.name } },
    }));
    assert.ok(session, 'Το δοκιμαστικό έργο χρειάζεται απενεργοποιημένη επιβεβαίωση email.');
    account.user = user.id;
  }
  const group = checked(await a.client.rpc('create_group', { p_name: 'Δοκιμή Realtime' }));
  const { groups } = checked(await a.client.rpc('dashboard'));
  assert.equal(checked(await b.client.rpc('dashboard')).groups.length, 0);
  const invite = groups.find((item) => item.id === group).invite_code;
  for (const account of [b, c]) {
    assert.equal(checked(await account.client.rpc('join_group', { p_code: invite })), group);
  }
  const meeting = checked(await a.client.rpc('create_meeting', {
    p_group: group, p_place: 'Μοναστηράκι', p_details: 'Έξοδος μετρό',
    p_starts_at: new Date(Date.now() + 10 * 60_000).toISOString(), p_minutes: 5,
  }));
  for (const account of [b, c]) {
    checked(await account.client.rpc('set_rsvp', { p_meeting: meeting, p_rsvp: 'going' }));
  }
  const watchers = await Promise.all([live(b.client, meeting), live(c.client, meeting)]);
  checked(await a.client.rpc('mark_arrival', { p_meeting: meeting }));
  let timer;
  try {
    await Promise.race([
      Promise.all(watchers.map((item) => item.notified)),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Χρονικό όριο ενημέρωσης κατάταξης')), 15000);
      }),
    ]);
  } finally { clearTimeout(timer); }

  checked(await b.client.rpc('mark_arrival', { p_meeting: meeting }));
  checked(await c.client.rpc('mark_arrival', { p_meeting: meeting }));
  const snapshot = checked(await a.client.rpc('dashboard'));
  assert.ok(snapshot.meetings.find((item) => item.id === meeting).closed_at);
  assert.deepEqual(snapshot.entries.filter((item) => item.meeting_id === meeting)
    .sort((left, right) => left.arrival_position - right.arrival_position).map((item) => item.user_id),
  accounts.map((account) => account.user));
  console.log('Επιτυχία: πραγματικοί λογαριασμοί Supabase Auth, ιδιωτική παρέα, ζωντανή ενημέρωση σε δύο συνδρομητές και αυτόματη λήξη.');
} finally {
  await Promise.all(accounts.map(({ client }) => client.removeAllChannels()));
}
