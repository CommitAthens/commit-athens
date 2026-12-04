export const avatars = {
  lime: { background: '#DDFC70', ink: '#292C13' },
  purple: { background: '#BCA6F8', ink: '#2D1C4E' },
  orange: { background: '#FFC49D', ink: '#4D2515' },
  blue: { background: '#A8C9FF', ink: '#192B4B' },
  pink: { background: '#F6AAD6', ink: '#4B1E3D' },
  mint: { background: '#A3E5D2', ink: '#163B32' },
};
export type AvatarColor = keyof typeof avatars;
export type Profile = { id: string; name: string; avatar: AvatarColor };
export type Group = { id: string; name: string; invite_code: string; owner_id: string };
export type Member = { group_id: string; user_id: string };
export type RSVP = 'pending' | 'going' | 'declined';
export type Entry = {
  meeting_id: string; user_id: string; rsvp: RSVP; muted: boolean;
  arrived_at: string | null; arrival_position: number | null;
};
export type Meeting = {
  id: string; group_id: string; organizer_id: string; place: string; details: string;
  starts_at: string; reminder_minutes: number; first_arrival_at: string | null; closed_at: string | null;
};
export type Snapshot = { profiles: Profile[]; groups: Group[]; members: Member[]; meetings: Meeting[]; entries: Entry[] };
export type NewMeeting = { group: string; place: string; details: string; startsAt: string; minutes: number };
export const empty: Snapshot = { profiles: [], groups: [], members: [], meetings: [], entries: [] };

const clock = new Intl.DateTimeFormat('el-GR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const shortDate = new Intl.DateTimeFormat('el-GR', { weekday: 'long', month: 'long', day: 'numeric' });
export const timeLabel = (iso: string) => clock.format(new Date(iso));
export function dateLabel(iso: string) {
  const value = shortDate.format(new Date(iso));
  return value.charAt(0).toLocaleUpperCase('el-GR') + value.slice(1);
}
export function localInputs(date: Date) {
  const pad = (number: number) => String(number).padStart(2, '0');
  return {
    day: `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}
export function parseDate(day: string, time: string) {
  const dateParts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(day.trim());
  const timeParts = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!dateParts || !timeParts) return null;
  const [d, m, y, h, min] = [...dateParts.slice(1), ...timeParts.slice(1)].map(Number) as [number, number, number, number, number];
  const result = new Date(y, m - 1, d, h, min);
  return result.getDate() === d && result.getMonth() === m - 1 && result.getFullYear() === y &&
    result.getHours() === h && result.getMinutes() === min ? result.toISOString() : null;
}
export function ranking(entries: Entry[]) {
  return entries.filter((entry) => entry.arrived_at !== null).sort((a, b) =>
    Date.parse(a.arrived_at!) - Date.parse(b.arrived_at!) || (a.arrival_position ?? 0) - (b.arrival_position ?? 0));
}
export function punctuality(arrival: string, start: string) {
  const difference = new Date(arrival).getTime() - new Date(start).getTime();
  const minutes = Math.round(Math.abs(difference) / 60000);
  if (!minutes) return 'Στην ώρα του ραντεβού';
  return difference < 0 ? `${minutes}′ νωρίτερα` : `${minutes}′ καθυστέρηση`;
}
export function fromFirst(arrival: string, first: string) {
  const seconds = Math.max(0, Math.round((new Date(arrival).getTime() - new Date(first).getTime()) / 1000));
  return seconds < 60 ? `+${seconds}″ από την πρώτη άφιξη` : `+${Math.round(seconds / 60)}′ από την πρώτη άφιξη`;
}
