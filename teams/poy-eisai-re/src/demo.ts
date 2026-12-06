import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultReminderMinutes, firstArrivalCopy } from '../supabase/functions/_shared/notification-copy';
import type { Entry, Meeting, Snapshot } from './model';

export const demoMeeting = 'demo-monastiraki';
export const demoStorage = 'poueisaire-demo-v1';
export const demoReminderSeconds = 4;
export const demoProfiles = [
  { id: 'michalis', name: 'Μιχάλης', avatar: 'lime' },
  { id: 'eleni', name: 'Ελένη', avatar: 'purple' },
  { id: 'nikos', name: 'Νίκος', avatar: 'orange' },
] as const;

export const makeEntry = (meeting_id: string, user_id: string, rsvp: Entry['rsvp'] = 'pending'): Entry =>
  ({ meeting_id, user_id, rsvp, muted: false, arrived_at: null, arrival_position: null });

export function makeDemo(seeded = true): Snapshot {
  const date = new Date();
  const saturday = (6 - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + saturday);
  date.setHours(21, 0, 0, 0);
  if (date.getTime() <= Date.now()) date.setDate(date.getDate() + 7);
  const stores = date.toISOString();
  const first = new Date(date.getTime() - 5 * 60000).toISOString();
  const group_id = 'demo-group';
  const sunday = new Date(date.getTime() - 6 * 86400000).toISOString();
  const history: Meeting = {
    id: 'demo-history', group_id, organizer_id: 'michalis', place: 'Πετράλωνα', details: 'Στην πλατεία Μερκούρη',
    starts_at: sunday, reminder_minutes: 5, first_arrival_at: sunday, closed_at: new Date(Date.parse(sunday) + 35 * 60000).toISOString(),
  };
  return {
    profiles: demoProfiles.map((person) => ({ ...person })),
    groups: [{ id: group_id, name: 'Οι Αργοπορημένοι', invite_code: 'PAREA2026', owner_id: 'michalis' }],
    members: demoProfiles.map((person) => ({ group_id, user_id: person.id })),
    meetings: [{
      id: demoMeeting, group_id, organizer_id: 'michalis', place: 'Μοναστηράκι',
      details: 'Έξοδος μετρό προς την πλατεία', starts_at: stores, reminder_minutes: defaultReminderMinutes,
      first_arrival_at: seeded ? first : null, closed_at: null,
    }, history],
    entries: [
      ...demoProfiles.map((person, i) => seeded && i === 0
        ? { ...makeEntry(demoMeeting, person.id, 'going'), arrived_at: first, arrival_position: 1 }
        : makeEntry(demoMeeting, person.id, 'going')),
      ...demoProfiles.map((person, i) => i === 2 ? makeEntry(history.id, person.id, 'going')
        : { ...makeEntry(history.id, person.id, 'going'), arrived_at: new Date(Date.parse(sunday) + i * 7 * 60000).toISOString(), arrival_position: i + 1 }),
    ],
  };
}

export async function loadDemo() {
  const saved = await AsyncStorage.getItem(demoStorage);
  return saved ? JSON.parse(saved) as Snapshot : makeDemo();
}

export function saveDemo(data: Snapshot) {
  return AsyncStorage.setItem(demoStorage, JSON.stringify(data));
}

export function demoArrivalNotice(data: Snapshot, meetings: Meeting[], userId: string, now: number) {
  for (const meeting of meetings) {
    if (!meeting.first_arrival_at || meeting.closed_at || now >= Date.parse(meeting.starts_at) + 2 * 60 * 60 * 1000) continue;
    const recipient = data.entries.find((entry) => entry.meeting_id === meeting.id && entry.user_id === userId);
    if (recipient?.rsvp !== 'going' || recipient.arrived_at || recipient.muted) continue;
    const arrival = data.entries.find((entry) => entry.meeting_id === meeting.id && entry.arrival_position === 1);
    const name = data.profiles.find((profile) => profile.id === arrival?.user_id)?.name;
    return {
      meetingId: meeting.id,
      ...firstArrivalCopy(name, meeting.place),
    };
  }
}

export function demoUpdate(data: Snapshot, meetingId: string, userId: string,
  action: 'arrive' | 'rsvp' | 'mute' | 'close' | 'interval', value?: string | number | boolean): Snapshot {
  const target = data.meetings.find((meeting) => meeting.id === meetingId);
  if (!target || target.closed_at) return data;
  const entry = data.entries.find((item) => item.meeting_id === meetingId && item.user_id === userId) ?? makeEntry(meetingId, userId);
  const arrivals = data.entries.filter((item) => item.meeting_id === meetingId && item.arrived_at);
  const position = arrivals.length + 1;
  const mockMinutes = [-5, 4, 12][position - 1] ?? 12 + position;
  const now = new Date().toISOString();
  let nextEntry = entry;
  let nextMeeting = target;
  if (action === 'arrive') {
    if (entry.rsvp !== 'going' || entry.arrived_at) return data;
    const arrived = meetingId === demoMeeting ? new Date(Date.parse(target.starts_at) + mockMinutes * 60000).toISOString() : now;
    nextEntry = { ...entry, arrived_at: arrived, arrival_position: position };
    nextMeeting = { ...target, first_arrival_at: target.first_arrival_at ?? arrived };
  }
  if (action === 'rsvp' && !entry.arrived_at) nextEntry = { ...entry, rsvp: value as Entry['rsvp'] };
  if (action === 'mute') nextEntry = { ...entry, muted: Boolean(value) };
  if (action === 'interval' && target.organizer_id === userId && !target.first_arrival_at &&
    Date.parse(target.starts_at) > Date.now()) nextMeeting = { ...target, reminder_minutes: Number(value) };
  if (action === 'close' && target.organizer_id === userId) nextMeeting = { ...target, closed_at: now };
  const entries = nextEntry === entry ? data.entries : [
    ...data.entries.filter((item) => item.meeting_id !== meetingId || item.user_id !== userId), nextEntry,
  ];
  if (nextMeeting.first_arrival_at && !entries.some((item) =>
    item.meeting_id === meetingId && item.rsvp === 'going' && !item.arrived_at)) {
    nextMeeting = { ...nextMeeting, closed_at: nextMeeting.closed_at ?? now };
  }
  return { ...data, entries, meetings: data.meetings.map((item) => item.id === meetingId ? nextMeeting : item) };
}
