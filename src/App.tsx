import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import { reminderCopy } from '../supabase/functions/_shared/notification-copy';
import { authReturn, errorLabel, rpc, supabase } from './backend';
import { demoArrivalNotice, demoMeeting, demoProfiles, demoReminderSeconds, demoUpdate, makeDemo, makeEntry } from './demo';
import { AuthForm, IntervalForm, MeetingForm, ProfileForm } from './Forms';
import { MeetingScreen, PersonStack } from './MeetingScreen';
import { dateLabel, ranking, timeLabel, type AvatarColor, type Group, type Meeting, type NewMeeting } from './model';
import { syncPush, unregisterPush, watchPush } from './push';
import { useStore } from './store';
import { Avatar, Button, Icon, Input, Sheet, Txt, color, type IconName } from './ui';

type Tab = 'meeting' | 'groups' | 'history';
type ModalName = 'profile' | 'group' | 'join' | 'meeting' | 'interval' | 'close' | 'invite' | 'reset' | 'notifications';
const navItems: { key: Tab; text: string; icon: IconName; active: IconName }[] = [
  { key: 'meeting', text: 'Συνάντηση', icon: 'location-outline', active: 'location' },
  { key: 'groups', text: 'Παρέες', icon: 'people-outline', active: 'people' },
  { key: 'history', text: 'Ιστορικό', icon: 'time-outline', active: 'time' },
];
const sheetTitles: Record<ModalName, string> = {
  profile: 'Το προφίλ σου', group: 'Νέα παρέα', join: 'Μπες σε παρέα', meeting: 'Νέα συνάντηση',
  interval: 'Διάστημα υπενθυμίσεων', close: 'Λήξη συνάντησης', invite: 'Πρόσκληση στην παρέα', reset: 'Επαναφορά επίδειξης',
  notifications: 'Ειδοποιήσεις επίδειξης',
};
const uniqueId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const codeFrom = (text: string) => {
  const clean = text.trim();
  return (/\/invite\/([A-Z0-9]+)/i.exec(clean)?.[1] ?? clean).toUpperCase();
};

export default function App() {
  return <SafeAreaProvider><StatusBar style="light" /><Root /></SafeAreaProvider>;
}

function Root() {
  const app = useStore();
  const { data, userId } = app;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const desktop = width >= 820;
  const compact = !desktop && (width <= 360 || height <= 680);
  const [tab, setTab] = useState<Tab>('meeting');
  const [selected, setSelected] = useState('');
  const [displayed, setDisplayed] = useState('');
  const [groupId, setGroupId] = useState('');
  const [modal, setModal] = useState<ModalName>();
  const [formValue, setFormValue] = useState('');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [historyFilter, setHistoryFilter] = useState('');
  const [invite, setInvite] = useState('');
  const [now, setNow] = useState(Date.now);
  const [demoReminder, setDemoReminder] = useState({ key: '', sequence: 0 });
  const inAction = useRef(false);
  const scroll = useRef<ScrollView>(null);

  const profile = data.profiles.find((item) => item.id === userId);
  const groups = data.groups.filter((group) => data.members.some((item) => item.group_id === group.id && item.user_id === userId));
  const meetings = data.meetings.filter((item) => groups.some((group) => group.id === item.group_id));
  const openMeetings = meetings.filter((item) => !item.closed_at).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const history = meetings.filter((item) => item.closed_at).sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
  const explicitMeeting = meetings.find((item) => item.id === selected);
  const nextMeeting = openMeetings.find((item) => item.first_arrival_at && Date.parse(item.starts_at) + 2 * 60 * 60 * 1000 > now)
    ?? openMeetings.find((item) => Date.parse(item.starts_at) >= now)
    ?? openMeetings.at(-1);
  const justClosed = meetings.find((item) => item.id === displayed && item.closed_at);
  const current = selected ? explicitMeeting : justClosed ?? nextMeeting;
  const currentId = current?.id ?? '';
  const currentGroup = groups.find((group) => group.id === current?.group_id);
  const modalGroup = groups.find((group) => group.id === groupId);
  const currentEntries = data.entries.filter((item) => item.meeting_id === current?.id);
  const ownEntry = currentEntries.find((item) => item.user_id === userId);
  const notice = !supabase ? demoArrivalNotice(data, openMeetings, userId, now) : undefined;
  const noticeKey = notice ? `${userId}/${notice.meetingId}` : '';
  const noticeCopy = demoReminder.key === noticeKey && demoReminder.sequence > 0
    ? reminderCopy(demoReminder.sequence) : notice;

  useEffect(() => {
    setDemoReminder({ key: noticeKey, sequence: 0 });
    if (!noticeKey) return;
    let sequence = 0;
    const timer = setInterval(() => {
      sequence += 1;
      setDemoReminder({ key: noticeKey, sequence });
    }, demoReminderSeconds * 1000);
    return () => clearInterval(timer);
  }, [noticeKey]);

  useEffect(() => {
    if (tab === 'meeting' && displayed !== currentId) setDisplayed(currentId);
  }, [tab, currentId, displayed]);

  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(''), 4300);
    return () => clearTimeout(timeout);
  }, [message]);

  useEffect(() => {
    const open = (id: string) => {
      setSelected(id);
      setTab('meeting');
      scroll.current?.scrollTo({ y: 0, animated: false });
    };
    const handle = (url: string | null) => {
      if (!url) return;
      const meeting = /\/meeting\/([\w-]+)/.exec(url)?.[1];
      if (meeting) open(meeting);
      const join = /\/invite\/([a-z0-9]+)/i.exec(url)?.[1];
      if (join) setInvite(join.toUpperCase());
      if (supabase) {
        const params = new URLSearchParams(url.split('#')[1] ?? '');
        const access = params.get('access_token');
        const refresh = params.get('refresh_token');
        if (access && refresh) {
          void supabase.auth.setSession({ access_token: access, refresh_token: refresh }).then(({ error }) => {
            if (error) setMessage(errorLabel(error));
            else if (Platform.OS === 'web') window.history.replaceState({}, '', authReturn);
          }).catch((error) => setMessage(errorLabel(error)));
        } else if (params.get('error')) setMessage('Ο σύνδεσμος επιβεβαίωσης έληξε ή δεν είναι έγκυρος.');
      }
    };
    if (Platform.OS === 'web') {
      document.documentElement.lang = 'el';
      handle(window.location.href);
    } else {
      void Linking.getInitialURL().then(handle);
    }
    const link = Linking.addEventListener('url', (event) => handle(event.url));
    const stopPush = supabase ? watchPush(open) : undefined;
    return () => { link.remove(); stopPush?.(); };
  }, []);

  useEffect(() => {
    if (userId && invite) {
      setFormValue(invite);
      setFormError('');
      setModal('join');
      setInvite('');
    }
  }, [userId, invite]);

  function navigate(next: Tab) {
    setTab(next);
    if (next === 'meeting') setSelected('');
    if (next === 'history') setHistoryFilter('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function showMeeting(id: string) {
    navigate('meeting');
    setSelected(id);
  }
  function showModal(name: ModalName, group?: string) {
    if (group) setGroupId(group);
    else if (name === 'meeting') setGroupId('');
    setFormError('');
    setFormValue('');
    setModal(name);
  }
  async function act(key: string, operation: () => Promise<void>, inForm = false) {
    if (inAction.current) return;
    inAction.current = true;
    setBusy(key);
    setFormError('');
    try {
      await operation();
      if (supabase && key !== 'logout' && key !== 'push') await app.refresh();
    } catch (error) {
      if (inForm) setFormError(errorLabel(error));
      else setMessage(errorLabel(error));
    } finally {
      inAction.current = false;
      setBusy('');
    }
  }

  function enablePush(inForm = false) {
    void act('push', async () => {
      const result = await syncPush(true);
      app.setPushState(result);
      setMessage(result === 'active' ? 'Οι ειδοποιήσεις ενεργοποιήθηκαν.'
        : result === 'disabled' ? 'Μπορείς να επιτρέψεις ειδοποιήσεις από τις ρυθμίσεις της συσκευής.'
          : 'Οι ειδοποιήσεις χρειάζονται εγκατεστημένο build σε κινητό.');
    }, inForm);
  }

  function editMeeting(action: 'arrive' | 'rsvp' | 'mute' | 'close' | 'interval', value?: boolean | string | number) {
    if (!current) return;
    const id = current.id;
    void act(action, async () => {
      if (supabase) {
        const args = { p_meeting: id };
        if (action === 'arrive') await rpc('mark_arrival', args);
        if (action === 'rsvp') await rpc('set_rsvp', { ...args, p_rsvp: value });
        if (action === 'mute') await rpc('set_mute', { ...args, p_muted: value });
        if (action === 'close') await rpc('close_meeting', args);
        if (action === 'interval') await rpc('set_interval', { ...args, p_minutes: value });
      } else {
        await app.changeDemo((snapshot) => demoUpdate(snapshot, id, userId, action, value));
      }
      if (action === 'arrive') {
        setSelected(id);
        setMessage('Η άφιξή σου καταγράφηκε!');
      }
      if (action === 'close' || action === 'interval') {
        setModal(undefined);
        if (action === 'close') { setSelected(id); setMessage('Η συνάντηση πέρασε στο ιστορικό.'); }
      }
    }, action === 'close' || action === 'interval');
  }

  function saveGroup(join: boolean) {
    const value = formValue.trim();
    if (!value) return;
    void act(join ? 'join' : 'group', async () => {
      if (join) {
        const code = codeFrom(value);
        if (supabase) await rpc('join_group', { p_code: code });
        else {
          const group = data.groups.find((item) => item.invite_code === code);
          if (!group) throw new Error('invite_invalid');
          await app.changeDemo((snapshot) => snapshot.members.some((item) => item.group_id === group.id && item.user_id === userId)
            ? snapshot : { ...snapshot, members: [...snapshot.members, { group_id: group.id, user_id: userId }] });
        }
      } else if (supabase) await rpc('create_group', { p_name: value });
      else {
        const id = uniqueId();
        await app.changeDemo((snapshot) => ({
          ...snapshot,
          groups: [...snapshot.groups, { id, name: value, invite_code: uniqueId().split('-').join('').slice(-8).toUpperCase(), owner_id: userId }],
          members: [...snapshot.members, { group_id: id, user_id: userId }],
        }));
      }
      navigate('groups');
      setMessage(join ? 'Μπήκες στην παρέα!' : 'Η παρέα δημιουργήθηκε.');
      setModal(undefined);
    }, true);
  }

  function saveMeeting(input: NewMeeting) {
    void act('meeting', async () => {
      let id: string;
      if (supabase) id = await rpc<string>('create_meeting', {
        p_group: input.group, p_place: input.place, p_details: input.details, p_starts_at: input.startsAt, p_minutes: input.minutes,
      });
      else {
        id = uniqueId();
        const meeting: Meeting = { id, group_id: input.group, organizer_id: userId, place: input.place, details: input.details,
          starts_at: input.startsAt, reminder_minutes: input.minutes, first_arrival_at: null, closed_at: null };
        await app.changeDemo((snapshot) => ({
          ...snapshot, meetings: [...snapshot.meetings, meeting],
          entries: [...snapshot.entries, ...snapshot.members.filter((item) => item.group_id === input.group)
            .map((item) => makeEntry(id, item.user_id, item.user_id === userId ? 'going' : 'pending'))],
        }));
      }
      showMeeting(id);
      setModal(undefined);
      setMessage('Η συνάντηση δημιουργήθηκε.');
    }, true);
  }

  function saveProfile(name: string, avatar: AvatarColor) {
    void act('profile', async () => {
      if (supabase) await rpc('save_profile', { p_name: name, p_avatar: avatar });
      else await app.changeDemo((snapshot) => ({ ...snapshot, profiles: snapshot.profiles.map((item) =>
        item.id === userId ? { ...item, name, avatar } : item) }));
      setMessage('Το προφίλ αποθηκεύτηκε.');
      setModal(undefined);
    }, true);
  }

  async function copy(text: string) {
    try {
      const copied = await Clipboard.setStringAsync(text);
      if (!copied) throw new Error();
      setMessage('Αντιγράφηκε.');
    } catch {
      setFormError('Δεν έγινε αντιγραφή. Μπορείς να επιλέξεις το κείμενο παραπάνω.');
    }
  }

  const nav = (compact: boolean) => <View style={compact ? styles.bottomItems : styles.nav}>
    {navItems.map((item) => <Pressable key={item.key} accessibilityRole="tab"
      accessibilityState={{ selected: tab === item.key }}
      onPress={() => navigate(item.key)}
      style={({ pressed }) => [styles.navItem, compact && styles.navMobile, tab === item.key && styles.navActive, pressed && { opacity: .8 }]}>
      <Icon name={tab === item.key ? item.active : item.icon} size={compact ? 20 : 17}
        tint={tab === item.key ? color.lime : color.muted} />
      <Txt style={[styles.navText, compact && styles.mobileNavText, tab === item.key && { color: color.lime }]}>{item.text}</Txt>
    </Pressable>)}
  </View>;

  return <View style={[styles.app, { paddingTop: insets.top }]}>
    <LinearGradient pointerEvents="none" colors={['#21172E', color.bg]} style={styles.backlight} />
    <View style={styles.top}>
      <View style={[styles.topInner, !desktop && styles.topMobile]}>
        <Pressable onPress={() => navigate('meeting')} accessibilityRole="button" accessibilityLabel="Πού είσαι ρε; Αρχική" style={styles.brand}>
          <View style={styles.logo}><Icon name="location" tint={color.ink} size={24} /></View>
          <Txt style={styles.wordmark}>Πού είσαι <Txt style={styles.wordmarkAccent}>ρε;</Txt></Txt>
        </Pressable>
        {!!userId && desktop && nav(false)}
        {!!userId && <View style={styles.headerActions}>
          {!supabase && <Pressable accessibilityRole="button" accessibilityLabel="Ειδοποιήσεις επίδειξης"
            onPress={() => showModal('notifications')} style={({ pressed }) => [
              styles.bell, notice && styles.bellActive, pressed && { opacity: .8 },
            ]}>
            <Icon name={notice ? 'notifications' : 'notifications-outline'} size={19} tint={notice ? color.lime : color.muted} />
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel="Το προφίλ σου" onPress={() => showModal('profile')}
            style={({ pressed }) => [styles.profileButton, pressed && { backgroundColor: color.raised }]}>
            <Avatar profile={profile} size={31} />
            {desktop && <Txt style={styles.profileName} numberOfLines={1}>{profile?.name ?? 'Προφίλ'}</Txt>}
            <Icon name="chevron-down" size={13} tint={color.muted} />
          </Pressable>
        </View>}
      </View>
    </View>
    <ScrollView ref={scroll} style={styles.scroller} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={[styles.page, !desktop && styles.pageMobile, { paddingBottom: 25 + (!desktop && userId ? 77 : insets.bottom) }]}>
        {app.loading && !profile && <View style={styles.loading}><ActivityIndicator color={color.lime} /><Txt>Φόρτωση…</Txt></View>}
        {!!app.problem && <View style={styles.warning}>
          <Txt style={styles.warningText}>{app.problem}</Txt>
          {!!userId && <Button label="Ξαναδοκίμασε" small onPress={() => void app.refresh()} />}
        </View>}
        {!app.loading && !userId && <AuthForm />}
        {!!userId && tab === 'meeting' && <>
          {notice && noticeCopy && !compact && <Pressable accessibilityRole="button" accessibilityHint="Ανοίγει τη συνάντηση"
            onPress={() => showMeeting(notice.meetingId)} style={styles.notice}>
            <Icon name="notifications" size={19} tint={color.lime} />
            <View style={styles.titleColumn}>
              <Txt style={styles.noticeLabel}>{noticeCopy.title}</Txt>
              <Txt accessibilityLiveRegion={modal === 'notifications' ? 'none' : 'polite'}>{noticeCopy.body}</Txt>
            </View>
            <Icon name="chevron-forward" size={16} tint={color.muted} />
          </Pressable>}
          <View style={styles.pageHead}>
            <View style={styles.headingText}>
              {currentGroup && <View style={styles.context}>
                <Icon name="people" tint={color.violet} size={15} /><Txt style={styles.contextText}>{currentGroup.name}</Txt>
              </View>}
              <Txt accessibilityRole="header" style={[styles.heading, !desktop && styles.headingMobile, compact && styles.headingCompact]}>
                {current?.closed_at ? 'Η συνάντηση' : 'Το επόμενο ραντεβού'}<Txt style={[styles.heading, styles.period, !desktop && styles.headingMobile, compact && styles.headingCompact]}>.</Txt>
              </Txt>
            </View>
            {desktop && groups.length > 0 && <Button label="Νέα συνάντηση" icon="add" variant="outline" onPress={() => showModal('meeting')} />}
            {!desktop && groups.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Νέα συνάντηση"
              onPress={() => showModal('meeting')} style={styles.addMobile}><Icon name="add" tint={color.lime} size={23} /></Pressable>}
          </View>
          {current ? <MeetingScreen key={current.id} meeting={current} entries={currentEntries} profiles={data.profiles}
            userId={userId} wide={desktop} compact={compact} busy={busy}
            enablePush={supabase && Platform.OS !== 'web' && app.pushState !== 'active' && ownEntry?.rsvp === 'going'
              && !ownEntry.arrived_at && !ownEntry.muted ? () => enablePush() : undefined}
            showPhoto={current.id === demoMeeting || /μοναστηράκι/i.test(current.place)} now={now}
            actions={{
              arrival: () => editMeeting('arrive'), rsvp: (going) => editMeeting('rsvp', going ? 'going' : 'declined'),
              mute: () => editMeeting('mute', !ownEntry?.muted), settings: () => showModal('interval'), close: () => showModal('close'),
            }} /> : !app.loading && <Empty icon="calendar-outline"
              text={selected ? 'Η συνάντηση δεν είναι διαθέσιμη.' : 'Δεν υπάρχει προγραμματισμένη συνάντηση.'}
              action={groups.length ? 'Νέα συνάντηση' : 'Φτιάξε παρέα'} onPress={() => showModal(groups.length ? 'meeting' : 'group')} />}
          {openMeetings.filter((item) => item.id !== current?.id).length > 0 && <View style={styles.section}>
            <Txt style={styles.sectionHead}>Άλλες συναντήσεις</Txt>
            {openMeetings.filter((item) => item.id !== current?.id).map((item) => <MeetingLink key={item.id} meeting={item}
              group={groups.find((group) => group.id === item.group_id)} onPress={() => showMeeting(item.id)} />)}
          </View>}
        </>}
        {!!userId && tab === 'groups' && <>
          <View style={styles.pageHead}>
            <Txt accessibilityRole="header" style={[styles.heading, !desktop && styles.headingMobile, compact && styles.headingCompact]}>Οι παρέες σου<Txt style={[styles.heading, styles.period, !desktop && styles.headingMobile, compact && styles.headingCompact]}>.</Txt></Txt>
          </View>
          <View style={styles.inlineActions}>
            <Button icon="add" label="Νέα παρέα" variant="main" onPress={() => showModal('group')} />
            <Button icon="enter-outline" label="Μπες σε παρέα" variant="outline" onPress={() => showModal('join')} />
          </View>
          {!groups.length && <Empty icon="people-outline" text="Δεν είσαι ακόμη σε κάποια παρέα." />}
          <View style={[styles.groupGrid, desktop && styles.groupGridWide]}>
            {groups.map((item) => {
              const people = data.members.filter((member) => member.group_id === item.id)
                .flatMap((member) => data.profiles.filter((person) => person.id === member.user_id));
              const groupMeetings = openMeetings.filter((meeting) => meeting.group_id === item.id);
              return <View style={[styles.group, desktop && styles.groupWide]} key={item.id}>
                <View style={styles.groupHeader}>
                  <View style={styles.tileIcon}><Icon name="people" tint={color.violet} size={23} /></View>
                  <View style={styles.titleColumn}><Txt style={styles.groupTitle}>{item.name}</Txt>
                    <Txt style={styles.secondary}>{people.length} {people.length === 1 ? 'μέλος' : 'μέλη'}</Txt></View>
                </View>
                <PersonStack people={people} />
                <Txt style={styles.secondary}>{people.map((person) => person.name).join(' · ')}</Txt>
                <View style={styles.inlineActions}>
                  <Button label="Πρόσκληση" icon="link-outline" onPress={() => showModal('invite', item.id)} small />
                  <Button label="Νέα συνάντηση" icon="add" onPress={() => showModal('meeting', item.id)} variant="outline" small />
                  <Button label="Ιστορικό" icon="time-outline" onPress={() => { navigate('history'); setHistoryFilter(item.id); }} variant="outline" small />
                </View>
                {groupMeetings.map((meeting) => <MeetingLink key={meeting.id} meeting={meeting} onPress={() => showMeeting(meeting.id)} />)}
              </View>;
            })}
          </View>
        </>}
        {!!userId && tab === 'history' && <>
          <View style={styles.pageHead}>
            <Txt accessibilityRole="header" style={[styles.heading, !desktop && styles.headingMobile, compact && styles.headingCompact]}>Ιστορικό<Txt style={[styles.heading, styles.period, !desktop && styles.headingMobile, compact && styles.headingCompact]}>.</Txt></Txt>
          </View>
          <View style={styles.inlineActions}>
            {[{ id: '', name: 'Όλες οι παρέες' }, ...groups].map((item) => <Pressable key={item.id}
              accessibilityRole="button" accessibilityState={{ selected: historyFilter === item.id }}
              style={[styles.filter, historyFilter === item.id && styles.filterOn]} onPress={() => setHistoryFilter(item.id)}>
              <Txt style={{ color: historyFilter === item.id ? color.lime : color.muted, fontWeight: '700' }}>{item.name}</Txt>
            </Pressable>)}
          </View>
          {!history.some((item) => !historyFilter || historyFilter === item.group_id) && <Empty icon="time-outline" text="Δεν έχουν ολοκληρωθεί συναντήσεις." />}
          <View style={styles.section}>
            {history.filter((item) => !historyFilter || historyFilter === item.group_id).map((item) => <MeetingLink key={item.id}
              meeting={item} group={groups.find((group) => group.id === item.group_id)} onPress={() => showMeeting(item.id)}
              count={ranking(data.entries.filter((entry) => entry.meeting_id === item.id)).length} />)}
          </View>
        </>}
        {!supabase && <View style={styles.demoFooter}><Icon name="flask-outline" tint={color.faint} size={14} />
          <Txt style={styles.demoText}>Λειτουργία επίδειξης</Txt>
          <Pressable accessibilityRole="button" onPress={() => showModal('profile')}><Txt style={styles.demoLink}>Αλλαγή προφίλ</Txt></Pressable>
        </View>}
      </View>
    </ScrollView>
    {!!userId && !desktop && <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 8) }]}>{nav(true)}</View>}
    {!!message && <View pointerEvents="none" style={[styles.toastWrap, { bottom: !desktop && userId ? 76 + insets.bottom : 24 + insets.bottom }]}>
      <View style={styles.toast}><Icon name="information-circle-outline" tint={color.lime} size={19} />
        <Txt accessibilityLiveRegion="polite" style={styles.toastText}>{message}</Txt></View>
    </View>}
    {modal && <Sheet key={modal} title={sheetTitles[modal]} onClose={() => { if (!busy) setModal(undefined); }} visible>
      {modal === 'profile' && profile && <>
        {!supabase && <View style={styles.demoPicker}>
          <Txt style={styles.subhead}>Δοκιμαστικά προφίλ</Txt>
          <View style={styles.inlineActions}>{demoProfiles.map((item) => {
            const person = data.profiles.find((candidate) => candidate.id === item.id) ?? item;
            return <Pressable key={person.id} accessibilityRole="button" accessibilityState={{ selected: userId === person.id }}
              accessibilityLabel={`Συνέχεια ως ${person.name}`} onPress={() => { app.setDemoUser(person.id); setModal(undefined); }}
              style={[styles.personChip, userId === person.id && styles.filterOn]}><Avatar profile={person} size={25} /><Txt>{person.name}</Txt></Pressable>;
          })}</View>
          <Button label="Επαναφορά επίδειξης" icon="refresh-outline" variant="outline" small onPress={() => showModal('reset')} />
        </View>}
        <ProfileForm key={profile.id} profile={profile} busy={busy === 'profile'} onSave={saveProfile} />
        {supabase && <>
          <Txt style={styles.secondary}>{app.pushState === 'active' ? 'Οι ειδοποιήσεις είναι ενεργές σε αυτή τη συσκευή.'
            : 'Οι ειδοποιήσεις είναι ανενεργές σε αυτή τη συσκευή.'}</Txt>
          <Button label="Ενεργοποίηση ειδοποιήσεων" icon="notifications-outline" busy={busy === 'push'} onPress={() => enablePush(true)} />
          <Button label="Αποσύνδεση" icon="log-out-outline" variant="outline" busy={busy === 'logout'} onPress={() => void act('logout', async () => {
            await unregisterPush();
            const { error } = await supabase!.auth.signOut({ scope: 'local' });
            if (error) throw error;
            navigate('meeting');
            setModal(undefined);
          }, true)} />
        </>}
      </>}
      {modal === 'reset' && <>
        <Txt style={styles.secondary}>Θα διαγραφούν οι αλλαγές στα δοκιμαστικά δεδομένα και η συνάντηση θα αρχίσει με τρία άτομα στον δρόμο.</Txt>
        <Button label="Επαναφορά και έναρξη" icon="refresh-outline" variant="main" busy={busy === 'reset'}
          onPress={() => void act('reset', async () => {
            await app.changeDemo(() => makeDemo(false));
            app.setDemoUser('michalis');
            showMeeting(demoMeeting);
            setModal(undefined);
          }, true)} />
      </>}
      {modal === 'notifications' && (notice && noticeCopy ? <>
        <View style={styles.noticeCard}>
          <Txt style={styles.noticeLabel}>{noticeCopy.title}</Txt>
          <Txt accessibilityLiveRegion="polite">{noticeCopy.body}</Txt>
        </View>
        <Txt style={styles.secondary}>Νέα υπενθύμιση επίδειξης κάθε {demoReminderSeconds}″.</Txt>
        <Button label="Άνοιγμα συνάντησης" icon="location-outline" variant="main"
          onPress={() => { showMeeting(notice.meetingId); setModal(undefined); }} />
      </> : <>
        <Txt style={styles.secondary}>Δεν υπάρχει ενεργή ειδοποίηση για το προφίλ σου.</Txt>
        <Txt style={styles.secondary}>Για δοκιμή, κάνε επαναφορά, πάτησε «Έφτασα!» ως Μιχάλης και μετά διάλεξε την Ελένη.</Txt>
        <Button label="Επαναφορά επίδειξης" icon="refresh-outline" onPress={() => showModal('reset')} />
      </>)}
      {(modal === 'group' || modal === 'join') && <>
        <Input label={modal === 'group' ? 'Όνομα παρέας' : 'Κωδικός ή σύνδεσμος πρόσκλησης'}
          autoCapitalize={modal === 'join' ? 'characters' : 'sentences'} value={formValue} onChangeText={setFormValue}
          maxLength={modal === 'group' ? 48 : 240} />
        <Button label={modal === 'group' ? 'Δημιουργία παρέας' : 'Μπες στην παρέα'} icon={modal === 'group' ? 'people' : 'enter-outline'}
          variant="main" onPress={() => saveGroup(modal === 'join')} busy={busy === modal} disabled={!formValue.trim()} />
      </>}
      {modal === 'meeting' && <MeetingForm groups={groups} defaultGroup={modalGroup?.id} onSave={saveMeeting} busy={busy === 'meeting'} />}
      {modal === 'interval' && current && <IntervalForm value={current.reminder_minutes} onSave={(value) => editMeeting('interval', value)} busy={busy === 'interval'} />}
      {modal === 'close' && <>
        <Txt style={styles.secondary}>Η τελική κατάταξη θα αποθηκευτεί στο ιστορικό της παρέας. Οι υπενθυμίσεις θα σταματήσουν.</Txt>
        <Button label="Λήξη συνάντησης" icon="flag" variant="danger" onPress={() => editMeeting('close')} busy={busy === 'close'} />
      </>}
      {modal === 'invite' && modalGroup && <>
        <Txt style={styles.secondary}>{modalGroup.name}</Txt>
        <Txt selectable style={styles.inviteCode}>{modalGroup.invite_code}</Txt>
        <Txt selectable style={styles.secondary}>{`poueisaire://invite/${modalGroup.invite_code}`}</Txt>
        <Button label="Αντιγραφή συνδέσμου" icon="link-outline" variant="main" onPress={() => void copy(`poueisaire://invite/${modalGroup.invite_code}`)} />
        <Button label="Αντιγραφή κωδικού" icon="copy-outline" variant="outline" onPress={() => void copy(modalGroup.invite_code)} />
      </>}
      {!!formError && <Txt style={styles.warningText} accessibilityLiveRegion="polite">{formError}</Txt>}
    </Sheet>}
  </View>;
}

function Empty({ icon, text, action, onPress }: { icon: IconName; text: string; action?: string; onPress?: () => void }) {
  return <View style={styles.empty}>
    <View style={styles.tileIcon}><Icon name={icon} tint={color.violet} size={24} /></View>
    <Txt style={styles.emptyText}>{text}</Txt>
    {!!action && onPress && <Button label={action} onPress={onPress} icon="add" variant="main" />}
  </View>;
}

function MeetingLink({ meeting, group, count, onPress }: { meeting: Meeting; group?: Group; count?: number; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.meetingLink, pressed && { backgroundColor: color.raised }]}>
    <View style={styles.tileIcon}><Icon name={meeting.closed_at ? 'flag-outline' : 'location-outline'} tint={color.violet} /></View>
    <View style={styles.titleColumn}>
      <Txt style={styles.linkTitle}>{meeting.place}</Txt>
      <Txt style={styles.secondary}>{dateLabel(meeting.starts_at)} · {timeLabel(meeting.starts_at)}{group ? ` · ${group.name}` : ''}</Txt>
    </View>
    {count !== undefined && <Txt style={styles.linkCount}>{count} {count === 1 ? 'άφιξη' : 'αφίξεις'}</Txt>}
    <Icon name="chevron-forward" size={17} />
  </Pressable>;
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: color.bg },
  backlight: { position: 'absolute', top: 0, left: 0, right: 0, height: 375, opacity: .73 },
  top: { backgroundColor: '#171321F2', borderBottomWidth: 1, borderColor: color.line, zIndex: 2 },
  topInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, maxWidth: 1176,
    marginHorizontal: 'auto', width: '100%', minHeight: 75, paddingHorizontal: 26 },
  topMobile: { paddingHorizontal: 15, minHeight: 61 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  logo: { height: 37, width: 37, borderRadius: 11, backgroundColor: color.lime, alignItems: 'center', justifyContent: 'center',
    transform: [{ rotate: '-6deg' }] },
  wordmark: { fontWeight: '900', fontSize: 20, letterSpacing: -.7 },
  wordmarkAccent: { color: color.lime, fontWeight: '900', fontSize: 20, letterSpacing: -.7 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#120F1A', borderRadius: 12,
    padding: 4, borderWidth: 1, borderColor: color.line },
  navItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12,
    paddingVertical: 8, minHeight: 37, borderRadius: 8 },
  navActive: { backgroundColor: '#2A2633' },
  navText: { color: color.muted, fontWeight: '800', fontSize: 13 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  bell: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: color.lineStrong },
  bellActive: { backgroundColor: '#293021', borderColor: '#58643A' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 13,
    backgroundColor: '#232921', borderRadius: 13, borderWidth: 1, borderColor: '#58643A' },
  noticeLabel: { color: color.lime, fontWeight: '800', fontSize: 13 },
  noticeCard: { gap: 5, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#58643A', backgroundColor: '#232921' },
  profileButton: { minHeight: 42, borderRadius: 24, borderWidth: 1, borderColor: color.lineStrong, paddingHorizontal: 5,
    paddingRight: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  profileName: { fontWeight: '800', maxWidth: 106, fontSize: 13 },
  scroller: { flex: 1 },
  page: { width: '100%', maxWidth: 1176, alignSelf: 'center', paddingHorizontal: 26, paddingTop: 40, gap: 22 },
  pageMobile: { paddingHorizontal: 14, paddingTop: 19, gap: 15 },
  pageHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 },
  headingText: { flexShrink: 1, gap: 8 },
  heading: { fontWeight: '900', fontSize: 47, letterSpacing: -2.35, lineHeight: 53 },
  headingMobile: { fontSize: 28, lineHeight: 33, letterSpacing: -1.15 },
  headingCompact: { fontSize: 23, lineHeight: 28, letterSpacing: -.85 },
  period: { color: color.lime },
  context: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 6, backgroundColor: color.violetBg,
    borderWidth: 1, borderColor: '#473760', borderRadius: 8, paddingVertical: 5, paddingHorizontal: 8 },
  contextText: { color: color.violet, fontWeight: '800', fontSize: 12 },
  addMobile: { width: 41, height: 41, alignItems: 'center', justifyContent: 'center', borderRadius: 11,
    borderWidth: 1, borderColor: color.lineStrong, backgroundColor: color.panel },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#171321', borderTopWidth: 1, borderColor: color.line,
    paddingHorizontal: 11, paddingTop: 6 },
  bottomItems: { flexDirection: 'row', gap: 4 },
  navMobile: { flex: 1, flexDirection: 'column', minHeight: 47, paddingVertical: 4, gap: 2 },
  mobileNavText: { fontSize: 10 },
  demoFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7, alignSelf: 'flex-start', paddingTop: 4 },
  demoText: { fontSize: 11, color: color.faint },
  demoLink: { fontSize: 11, color: color.violet, fontWeight: '700', paddingHorizontal: 5, textDecorationLine: 'underline' },
  inlineActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  groupGrid: { gap: 13 }, groupGridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  group: { backgroundColor: color.surface, gap: 12, padding: 16, borderRadius: 17, borderWidth: 1, borderColor: color.line },
  groupWide: { width: '48%', minWidth: 350 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  groupTitle: { fontSize: 19, fontWeight: '900' },
  titleColumn: { flex: 1, gap: 3 },
  secondary: { color: color.muted, lineHeight: 19, fontSize: 13 },
  section: { gap: 9 }, sectionHead: { fontSize: 22, fontWeight: '900' },
  meetingLink: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, backgroundColor: color.surface,
    borderWidth: 1, borderColor: color.line, borderRadius: 13 },
  linkTitle: { fontSize: 16, fontWeight: '900' },
  linkCount: { fontSize: 12, color: color.violet, fontWeight: '800' },
  tileIcon: { width: 41, height: 41, borderRadius: 11, backgroundColor: color.violetBg, alignItems: 'center', justifyContent: 'center' },
  filter: { borderWidth: 1, borderColor: color.lineStrong, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 9 },
  filterOn: { backgroundColor: '#293021', borderColor: '#58643A' },
  empty: { backgroundColor: color.surface, padding: 24, borderRadius: 17, borderWidth: 1, borderColor: color.line, gap: 12,
    alignItems: 'flex-start' },
  emptyText: { fontSize: 17, fontWeight: '800' },
  loading: { gap: 10, flexDirection: 'row', alignItems: 'center' },
  warning: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 13, backgroundColor: color.raised, borderRadius: 10 },
  warningText: { color: color.danger, lineHeight: 19 },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 5 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 7, maxWidth: 460, paddingHorizontal: 14, paddingVertical: 11,
    backgroundColor: '#282234', borderColor: color.lineStrong, borderWidth: 1, borderRadius: 11 },
  toastText: { color: color.text, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  demoPicker: { gap: 10, paddingBottom: 13, borderBottomWidth: 1, borderColor: color.line },
  subhead: { fontSize: 15, fontWeight: '800' },
  personChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: color.lineStrong,
    borderRadius: 18, paddingHorizontal: 6, paddingVertical: 4 },
  inviteCode: { fontSize: 28, letterSpacing: 3, fontWeight: '900', color: color.lime },
});
