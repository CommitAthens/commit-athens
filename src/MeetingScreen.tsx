import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { dateLabel, fromFirst, punctuality, ranking, timeLabel, type Entry, type Meeting, type Profile } from './model';
import { Avatar, Button, Icon, Txt, color, type IconName } from './ui';

const photo = require('../assets/athens.jpg');
const photoMobile = require('../assets/athens-mobile.jpg');

type Actions = {
  arrival: () => void; rsvp: (going: boolean) => void; mute: () => void; settings: () => void; close: () => void;
};
type Props = {
  meeting: Meeting; entries: Entry[]; profiles: Profile[]; userId: string;
  wide: boolean; compact: boolean; busy: string; actions: Actions; showPhoto: boolean; now: number; enablePush?: () => void;
};

function Chip({ icon, text }: { icon: IconName; text: string }) {
  return <View style={s.chip}><Icon name={icon} size={16} tint={color.violet} /><Txt style={s.chipText}>{text}</Txt></View>;
}

export function PersonStack({ people, limit = 5 }: { people: Profile[]; limit?: number }) {
  return <View style={s.stack} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {people.slice(0, limit).map((person, index) => <View key={person.id} style={[s.stacked, index > 0 && { marginLeft: -9 }]}>
      <Avatar profile={person} size={31} />
    </View>)}
    {people.length > limit && <View style={[s.stacked, s.extra]}><Txt style={s.extraText}>+{people.length - limit}</Txt></View>}
  </View>;
}

export function MeetingScreen({ meeting, entries, profiles, userId, wide, compact, busy, actions, showPhoto, now, enablePush }: Props) {
  const people = new Map(profiles.map((profile) => [profile.id, profile]));
  const current = entries.find((entry) => entry.user_id === userId);
  const arrived = ranking(entries);
  const waiting = entries.filter((entry) => entry.rsvp === 'going' && !entry.arrived_at);
  const pending = entries.filter((entry) => entry.rsvp === 'pending');
  const declined = entries.filter((entry) => entry.rsvp === 'declined');
  const attending = entries.filter((entry) => entry.rsvp === 'going');
  const attendingPeople = attending.map((entry) => people.get(entry.user_id)).filter((person): person is Profile => !!person);
  const closed = !!meeting.closed_at;
  const organizer = meeting.organizer_id === userId;
  const settings = organizer && !meeting.first_arrival_at && Date.parse(meeting.starts_at) > now;
  const reminderExpired = now >= Date.parse(meeting.starts_at) + 2 * 60 * 60 * 1000;
  const status = closed ? 'Ολοκληρώθηκε' : meeting.first_arrival_at ? 'Σε εξέλιξη' : 'Προγραμματισμένο';

  return <View style={[s.columns, wide && s.columnsWide]}>
    <View style={[s.left, wide && { flex: 1.49 }]}>
      <View style={s.card}>
        <View style={[s.hero, wide && s.heroWide, compact && s.heroCompact]}>
          {showPhoto && <Image source={wide ? photo : photoMobile} resizeMode="cover" style={s.heroImage}
            accessible={false} importantForAccessibility="no" />}
          <LinearGradient colors={showPhoto ? ['#150D2A0A', '#18112919', '#191424E8'] : ['#453060', '#302045', '#21182D']}
            locations={[0, .38, 1]} style={StyleSheet.absoluteFill} />
          <View style={s.heroTop}>
            <View style={s.status}>
              <View style={[s.dot, { backgroundColor: closed ? color.muted : meeting.first_arrival_at ? color.lime : color.violet }]} />
              <Txt style={s.statusText}>{status}</Txt>
            </View>
            <View style={s.heroPin}><Icon name="location-outline" size={22} tint={color.text} /></View>
          </View>
          <View style={s.heroCopy}>
            <Txt accessibilityRole="header" style={[s.place, wide && s.placeWide, compact && s.placeCompact]}>{meeting.place}</Txt>
            {!!meeting.details && <Txt style={s.details}>{meeting.details}</Txt>}
            <View style={s.chips}>
              <Chip icon="calendar-outline" text={dateLabel(meeting.starts_at)} />
              <Chip icon="time-outline" text={timeLabel(meeting.starts_at)} />
            </View>
          </View>
        </View>
        <View style={[s.cardBody, wide && s.cardBodyWide, compact && s.cardBodyCompact]}>
          <View style={s.cardMeta}>
            <View style={s.attending}>
              {attendingPeople.length ? <PersonStack people={attendingPeople} />
                : <View style={s.softIcon}><Icon name="people-outline" tint={color.violet} size={19} /></View>}
              <View style={s.metaCopy}>
                <Txt style={s.metaName}>{attending.length === 1 ? '1 άτομο θα έρθει' : `${attending.length} άτομα θα έρθουν`}</Txt>
              </View>
            </View>
            {!closed && <View style={s.countBadge}><Txt style={s.countText}>{arrived.length}/{attending.length} έφτασαν</Txt></View>}
          </View>
          {closed ? <View style={s.meetingActions}>
            {current?.arrived_at && <Button variant="saved" label={`Έφτασες στις ${timeLabel(current.arrived_at)}`}
              icon="checkmark-circle" onPress={actions.arrival} disabled style={s.arriveButton} />}
            <View style={s.finished}><Icon name="flag-outline" tint={color.violet} /><Txt style={s.finishedText}>Η συνάντηση έληξε</Txt></View>
          </View>
            : <View style={s.meetingActions}>
              <Button
                variant={current?.arrived_at ? 'saved' : 'main'}
                label={current?.arrived_at ? `Έφτασες στις ${timeLabel(current.arrived_at)}` : 'Έφτασα!'}
                icon={current?.arrived_at ? 'checkmark-circle' : 'location'}
                onPress={actions.arrival} busy={busy === 'arrive'}
                disabled={!!current?.arrived_at || current?.rsvp !== 'going'}
                style={s.arriveButton}
              />
              {!current?.arrived_at && <View style={s.rsvp}>
                <Pressable onPress={() => actions.rsvp(true)} accessibilityRole="button"
                  accessibilityState={{ selected: current?.rsvp === 'going', disabled: !!busy }} disabled={!!busy}
                  style={({ pressed }) => [s.rsvpButton, current?.rsvp === 'going' && s.rsvpSelected, pressed && { opacity: .7 }]}>
                  <Icon name="checkmark" size={17} tint={current?.rsvp === 'going' ? color.lime : color.muted} />
                  <Txt style={[s.rsvpText, current?.rsvp === 'going' && { color: color.lime }]}>Θα έρθω</Txt>
                </Pressable>
                <Pressable onPress={() => actions.rsvp(false)} accessibilityRole="button"
                  accessibilityState={{ selected: current?.rsvp === 'declined', disabled: !!busy }} disabled={!!busy}
                  style={({ pressed }) => [s.rsvpButton, current?.rsvp === 'declined' && s.rsvpSelected, pressed && { opacity: .7 }]}>
                  <Icon name="close" size={17} tint={current?.rsvp === 'declined' ? color.lime : color.muted} />
                  <Txt style={[s.rsvpText, current?.rsvp === 'declined' && { color: color.lime }]}>Δεν θα έρθω</Txt>
                </Pressable>
              </View>}
              {current?.rsvp !== 'going' && !current?.arrived_at && <Txt style={s.metaNote}>Δήλωσε συμμετοχή για να καταγράψεις άφιξη.</Txt>}
            </View>}
        </View>
      </View>
      {!closed && organizer && <View style={s.organizer}>
        {settings && <Button label="Αλλαγή διαστήματος" icon="options-outline" onPress={actions.settings} variant="outline" small />}
        <Button label="Λήξη συνάντησης" icon="flag-outline" onPress={actions.close} variant="danger" small />
      </View>}
    </View>
    <View style={[s.right, wide && { flex: 1 }]}>
      <View style={s.card}>
        <View style={s.boardHead}>
          <View style={s.boardTitle}>
            <View style={s.softIcon}><Icon name="podium-outline" tint={color.violet} size={21} /></View>
            <View style={{ flexShrink: 1 }}>
              <Txt accessibilityRole="header" style={s.sectionTitle}>Σειρά άφιξης</Txt>
              {closed && <Txt style={s.metaNote}>Τελική κατάταξη</Txt>}
            </View>
          </View>
          {!closed && <View style={s.live}><View style={s.dot} /><Txt style={s.liveText}>Ζωντανά</Txt></View>}
        </View>
        <View style={s.boardRows} accessibilityLiveRegion="polite">
          {arrived.length === 0 && <View style={s.rankEmpty}>
            <Icon name="hourglass-outline" tint={color.violet} size={23} />
            <Txt style={s.metaNote}>Καμία καταγεγραμμένη άφιξη ακόμα.</Txt>
          </View>}
          {arrived.map((entry, index) => {
            const profile = people.get(entry.user_id);
            const first = arrived[0]?.arrived_at;
            const actual = entry.arrived_at!;
            return <View key={entry.user_id} style={[s.rankRow, index === 0 && s.firstRank]}>
              <View style={s.rankNumber}><Txt style={[s.rankText, index === 0 && { color: color.lime }]}>{index + 1}</Txt></View>
              <Avatar profile={profile} size={34} />
              <View style={s.rankName}>
                <Txt style={s.name}>{profile?.name ?? 'Μέλος'}{entry.user_id === userId ? ' · Εσύ' : ''}</Txt>
                <Txt style={s.rankDetail}>{index === 0 ? 'Πρώτη άφιξη' : first ? fromFirst(actual, first) : ''}</Txt>
              </View>
              <View style={s.rankTime}>
                <Txt style={s.time}>{timeLabel(actual)}</Txt>
                <Txt style={[s.rankDetail, { color: Date.parse(actual) <= Date.parse(meeting.starts_at) ? color.lime : color.orange }]}>
                  {punctuality(actual, meeting.starts_at)}
                </Txt>
              </View>
            </View>;
          })}
        </View>
        {closed ? <Unranked title="Χωρίς καταγεγραμμένη άφιξη" icon="remove-circle-outline"
          entries={[...waiting, ...pending, ...declined]} profiles={people} userId={userId} />
          : <>
            <Unranked title="Ακόμα στον δρόμο" icon="walk-outline" entries={waiting} profiles={people} userId={userId} empty="Κανείς στον δρόμο." />
            <Unranked title="Δεν έχουν απαντήσει" icon="help-circle-outline" entries={pending} profiles={people} userId={userId} />
            <Unranked title="Δεν θα έρθουν" icon="close-circle-outline" entries={declined} profiles={people} userId={userId} />
          </>}
      </View>
      {!closed && <View style={s.reminders}>
        <View style={s.softIcon}><Icon name={current?.muted ? 'notifications-off-outline' : 'notifications-outline'} tint={color.violet} size={21} /></View>
        <View style={s.reminderCopy}>
          <Txt style={s.reminderTitle}>Υπενθυμίσεις</Txt>
          <Txt style={s.metaNote}>{reminderExpired ? 'Οι υπενθυμίσεις έληξαν.'
            : current?.muted ? 'Σε σίγαση για εσένα' : `Κάθε ${meeting.reminder_minutes}′ μετά την πρώτη άφιξη`}</Txt>
          {enablePush && !reminderExpired && <Pressable onPress={enablePush} accessibilityRole="button"
            disabled={!!busy} hitSlop={6} style={s.pushLink}>
            <Txt style={s.pushLinkText}>Ενεργοποίηση ειδοποιήσεων</Txt>
          </Pressable>}
        </View>
        <Pressable accessibilityRole="switch" accessibilityLabel="Υπενθυμίσεις για αυτή τη συνάντηση"
          aria-checked={!current?.muted && !reminderExpired}
          accessibilityState={{ checked: current ? !current.muted : true, disabled: !!busy || reminderExpired }}
          disabled={!!busy || reminderExpired} onPress={actions.mute} hitSlop={8}
          style={[s.switch, !current?.muted && !reminderExpired && s.switchOn]}>
          <View style={[s.switchKnob, !current?.muted && !reminderExpired && s.switchKnobOn]} />
        </Pressable>
      </View>}
    </View>
  </View>;
}

function Unranked({ title, icon, entries, profiles, userId, empty }: {
  title: string; icon: IconName; entries: Entry[]; profiles: Map<string, Profile>; userId: string; empty?: string;
}) {
  if (!entries.length && !empty) return null;
  return <View style={s.unranked}>
    <View style={s.waitHeader}>
      <Icon name={icon} tint={color.orange} size={17} />
      <Text style={s.waitTitle}>{title}</Text>
      <View style={s.waitBadge}><Txt style={s.waitCount}>{entries.length}</Txt></View>
    </View>
    {!entries.length && <Txt style={s.waitEmpty}>{empty}</Txt>}
    {entries.map((entry) => {
      const profile = profiles.get(entry.user_id);
      return <View style={s.waitRow} key={entry.user_id}>
        <Avatar profile={profile} size={30} />
        <Txt style={s.waitName}>{profile?.name ?? 'Μέλος'}</Txt>
        {entry.user_id === userId && <Txt style={s.you}>Εσύ</Txt>}
        <Icon name="remove-outline" tint={color.faint} size={17} />
      </View>;
    })}
  </View>;
}

const s = StyleSheet.create({
  columns: { gap: 18 }, columnsWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 23 },
  left: { minWidth: 0, gap: 12 }, right: { minWidth: 0, gap: 14 },
  card: { backgroundColor: color.surface, borderRadius: 22, borderWidth: 1, borderColor: color.line, overflow: 'hidden' },
  heroImage: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  hero: { minHeight: 224, overflow: 'hidden', backgroundColor: '#30203F', padding: 17, justifyContent: 'space-between', gap: 25 },
  heroWide: { minHeight: 296, padding: 25 },
  heroCompact: { minHeight: 179, padding: 13, gap: 10 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  status: { flexDirection: 'row', gap: 7, alignItems: 'center', backgroundColor: '#171323CC', borderWidth: 1,
    borderColor: '#76648E83', borderRadius: 24, paddingHorizontal: 10, paddingVertical: 6 },
  dot: { width: 7, height: 7, borderRadius: 9, backgroundColor: color.lime },
  statusText: { fontSize: 11, letterSpacing: .55, textTransform: 'uppercase', fontWeight: '800', color: color.text },
  heroPin: { width: 37, height: 37, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#21183188', borderWidth: 1, borderColor: '#A38ABC80' },
  heroCopy: { gap: 6 },
  place: { fontSize: 35, fontWeight: '900', letterSpacing: -1.5, lineHeight: 42, color: '#FBF7FF' },
  placeWide: { fontSize: 52, lineHeight: 59, letterSpacing: -2.4 },
  placeCompact: { fontSize: 29, lineHeight: 35, letterSpacing: -1.15 },
  details: { color: '#E1D8EE', fontSize: 15, lineHeight: 21, fontWeight: '500' },
  chips: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7, marginTop: 7 },
  chip: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#241E33DD',
    borderWidth: 1, borderColor: '#5A496D', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8 },
  chipText: { fontWeight: '700', fontSize: 12, color: '#F3ECFC' },
  cardBody: { padding: 15, gap: 15 }, cardBodyWide: { padding: 21, gap: 19 },
  cardBodyCompact: { padding: 12, gap: 11 },
  cardMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 7 },
  attending: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  metaCopy: { flexShrink: 1, gap: 2 },
  metaName: { fontSize: 14, fontWeight: '800' },
  metaNote: { fontSize: 12, color: color.muted, lineHeight: 17 },
  stack: { flexDirection: 'row', alignItems: 'center', marginLeft: -2 },
  stacked: { padding: 2, backgroundColor: color.surface, borderRadius: 30 },
  extra: { width: 34, height: 34, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  extraText: { fontSize: 11, fontWeight: '700' },
  countBadge: { backgroundColor: color.violetBg, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8 },
  countText: { fontSize: 11, color: color.violet, fontWeight: '800' },
  meetingActions: { gap: 9 },
  arriveButton: { width: '100%', minHeight: 57 },
  rsvp: { flexDirection: 'row', gap: 8 },
  rsvpButton: { minHeight: 41, flex: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5,
    borderWidth: 1, borderColor: color.lineStrong, borderRadius: 10 },
  rsvpSelected: { backgroundColor: '#23291D', borderColor: '#445034' },
  rsvpText: { color: color.muted, fontSize: 13, fontWeight: '700' },
  finished: { backgroundColor: color.raised, padding: 13, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row', gap: 8 },
  finishedText: { color: color.violet, fontWeight: '700' },
  organizer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' },
  boardHead: { flexDirection: 'row', gap: 8, justifyContent: 'space-between', alignItems: 'center', padding: 15, paddingBottom: 13 },
  boardTitle: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 },
  softIcon: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: color.violetBg },
  sectionTitle: { fontWeight: '900', fontSize: 19, letterSpacing: -.45, marginBottom: 1 },
  live: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12, backgroundColor: '#283020' },
  liveText: { fontWeight: '800', color: color.lime, fontSize: 11 },
  boardRows: { paddingHorizontal: 13, gap: 6 },
  rankEmpty: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderWidth: 1, borderColor: color.line, borderRadius: 11 },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 60, borderWidth: 1, borderColor: color.line,
    borderRadius: 11, paddingHorizontal: 8, paddingVertical: 7, backgroundColor: color.panel },
  firstRank: { backgroundColor: '#26291F', borderColor: '#3D462F' },
  rankNumber: { backgroundColor: '#19172499', height: 24, width: 23, alignItems: 'center', justifyContent: 'center', borderRadius: 7 },
  rankText: { color: color.violet, fontWeight: '900', fontSize: 12 },
  rankName: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontWeight: '800', fontSize: 13 },
  rankDetail: { color: color.muted, fontSize: 10, lineHeight: 13 },
  rankTime: { alignItems: 'flex-end', gap: 2, maxWidth: '36%' },
  time: { fontWeight: '900', fontSize: 14, fontVariant: ['tabular-nums'] },
  unranked: { borderTopWidth: 1, borderColor: color.line, marginTop: 13, paddingHorizontal: 15, paddingTop: 11, paddingBottom: 7 },
  waitHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
  waitTitle: { color: color.text, fontSize: 13, fontWeight: '800', flex: 1 },
  waitBadge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: color.violetBg },
  waitCount: { color: color.violet, fontSize: 11, fontWeight: '800' },
  waitRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 45 },
  waitName: { fontSize: 13, fontWeight: '700', flex: 1 },
  waitEmpty: { color: color.muted, fontSize: 12, paddingVertical: 7 },
  you: { color: color.violet, fontSize: 10, fontWeight: '800', backgroundColor: color.violetBg,
    borderRadius: 5, paddingVertical: 3, paddingHorizontal: 6 },
  reminders: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderRadius: 15,
    backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
  reminderCopy: { flex: 1, gap: 2 },
  reminderTitle: { fontWeight: '800', fontSize: 13 },
  pushLink: { alignSelf: 'flex-start', paddingVertical: 5 },
  pushLinkText: { color: color.violet, fontSize: 12, fontWeight: '800', textDecorationLine: 'underline' },
  switch: { width: 44, height: 26, borderRadius: 20, justifyContent: 'center', alignItems: 'flex-start', paddingHorizontal: 3,
    backgroundColor: '#373148' },
  switchOn: { backgroundColor: '#9E82ED', alignItems: 'flex-end' },
  switchKnob: { width: 20, height: 20, borderRadius: 12, backgroundColor: color.muted },
  switchKnobOn: { backgroundColor: '#1C152B' },
});
