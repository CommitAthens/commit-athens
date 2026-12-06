import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { defaultReminderMinutes } from '../supabase/functions/_shared/notification-copy';
import { authReturn, errorLabel, supabase } from './backend';
import { avatars, dateLabel, localInputs, parseDate, type AvatarColor, type Group, type NewMeeting, type Profile } from './model';
import { Avatar, Button, Icon, Input, Txt, color } from './ui';

export function AuthForm() {
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);
  const ready = email.trim().includes('@') && password.length >= 8 && (!signup || !!name.trim());

  async function submit() {
    if (!ready || working) return;
    setWorking(true);
    setMessage('');
    try {
      const credentials = { email: email.trim(), password };
      const result = signup ? await supabase!.auth.signUp({
        ...credentials, options: { data: { name: name.trim() }, emailRedirectTo: authReturn },
      }) : await supabase!.auth.signInWithPassword(credentials);
      if (result.error) throw result.error;
      if (signup && !result.data.session) setMessage('Σου στείλαμε σύνδεσμο επιβεβαίωσης στο email σου.');
    } catch (error) {
      setMessage(errorLabel(error));
    } finally { setWorking(false); }
  }

  return <View style={styles.auth}>
    <View style={styles.authIcon}><Icon name="location" size={27} tint={color.ink} /></View>
    <Txt accessibilityRole="header" style={styles.authTitle}>{signup ? 'Φτιάξε λογαριασμό' : 'Σύνδεση'}</Txt>
    {signup && <Input label="Εμφανιζόμενο όνομα" value={name} onChangeText={setName} maxLength={36} autoComplete="name" />}
    <Input label="Διεύθυνση email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
    <Input label="Κωδικός πρόσβασης" value={password} onChangeText={setPassword} secureTextEntry
      autoComplete={signup ? 'new-password' : 'current-password'} onSubmitEditing={() => void submit()} />
    {signup && <Txt style={styles.hint}>Χρησιμοποίησε τουλάχιστον 8 χαρακτήρες.</Txt>}
    <Button label={signup ? 'Εγγραφή' : 'Σύνδεση'} onPress={() => void submit()} variant="main" disabled={!ready} busy={working} />
    {!!message && <Txt accessibilityLiveRegion="polite" style={styles.hint}>{message}</Txt>}
    <Button label={signup ? 'Έχω ήδη λογαριασμό' : 'Δημιουργία λογαριασμού'} variant="outline"
      onPress={() => { setSignup(!signup); setMessage(''); }} />
  </View>;
}

export function ProfileForm({ profile, onSave, busy }: {
  profile: Profile; onSave: (name: string, avatar: AvatarColor) => void; busy: boolean;
}) {
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState(profile.avatar);
  const names: Record<AvatarColor, string> = { lime: 'Λαχανί', purple: 'Λιλά', orange: 'Ροδακινί', blue: 'Γαλάζιο', pink: 'Ροζ', mint: 'Μέντα' };
  return <>
    <Input label="Εμφανιζόμενο όνομα" value={name} onChangeText={setName} maxLength={36} />
    <Txt style={styles.label}>Χρώμα άβαταρ</Txt>
    <View style={styles.options}>
      {(Object.keys(avatars) as AvatarColor[]).map((tone) => <Pressable key={tone}
        accessibilityRole="button" accessibilityLabel={names[tone]} accessibilityState={{ selected: tone === avatar }}
        onPress={() => setAvatar(tone)} style={[styles.avatarOption, tone === avatar && styles.selected]}>
        <Avatar profile={{ ...profile, name: name || profile.name, avatar: tone }} size={35} />
      </Pressable>)}
    </View>
    <Button label="Αποθήκευση προφίλ" icon="checkmark" variant="main" disabled={!name.trim()} busy={busy}
      onPress={() => onSave(name.trim(), avatar)} />
  </>;
}

export function MeetingForm({ groups, defaultGroup, busy, onSave }: {
  groups: Group[]; defaultGroup?: string; busy: boolean; onSave: (value: NewMeeting) => void;
}) {
  const initial = localInputs(new Date(Date.now() + 60 * 60 * 1000));
  const [group, setGroup] = useState(defaultGroup ?? groups[0]?.id ?? '');
  const [place, setPlace] = useState('');
  const [details, setDetails] = useState('');
  const [day, setDay] = useState(initial.day);
  const [time, setTime] = useState(initial.time);
  const [minutes, setMinutes] = useState(String(defaultReminderMinutes));
  const date = parseDate(day, time);
  const future = date && Date.parse(date) > Date.now();
  const validMinutes = /^\d{1,2}$/.test(minutes) && Number(minutes) >= 1 && Number(minutes) <= 60;
  const ready = !!group && !!place.trim() && !!future && validMinutes;
  return <>
    <Txt style={styles.label}>Παρέα</Txt>
    <View style={styles.options}>{groups.map((item) => <Pressable accessibilityRole="button" key={item.id}
      onPress={() => setGroup(item.id)} accessibilityState={{ selected: group === item.id }}
      style={[styles.option, group === item.id && styles.selected]}><Txt style={styles.label}>{item.name}</Txt></Pressable>)}</View>
    <Input label="Σημείο συνάντησης" value={place} onChangeText={setPlace} placeholder="π.χ. Μοναστηράκι" placeholderTextColor={color.faint} maxLength={80} />
    <Input label="Λεπτομέρειες σημείου" value={details} onChangeText={setDetails} placeholder="π.χ. Έξοδος μετρό προς την πλατεία"
      placeholderTextColor={color.faint} maxLength={180} />
    <View style={styles.options}>
      <View style={{ flex: 1 }}><Input label="Ημερομηνία (ΗΗ/ΜΜ/ΕΕΕΕ)" value={day} onChangeText={setDay} maxLength={10} /></View>
      <View style={{ flex: 1 }}><Input label="Ώρα (ΩΩ:ΛΛ)" value={time} onChangeText={setTime} maxLength={5} /></View>
    </View>
    <Txt style={styles.hint}>{!date ? 'Συμπλήρωσε έγκυρη ημερομηνία και ώρα.' : !future ? 'Διάλεξε ώρα στο μέλλον.' : dateLabel(date)}</Txt>
    <Input label="Υπενθύμιση κάθε πόσα λεπτά (1–60)" value={minutes} onChangeText={setMinutes}
      keyboardType="number-pad" maxLength={2} />
    <Button label="Δημιουργία συνάντησης" icon="calendar-outline" variant="main" disabled={!ready} busy={busy}
      onPress={() => { if (date && ready) onSave({ group, place: place.trim(), details: details.trim(), startsAt: date, minutes: Number(minutes) }); }} />
  </>;
}

export function IntervalForm({ value, onSave, busy }: { value: number; onSave: (value: number) => void; busy: boolean }) {
  const [minutes, setMinutes] = useState(String(value));
  const ready = /^\d{1,2}$/.test(minutes) && Number(minutes) >= 1 && Number(minutes) <= 60;
  return <>
    <Input label="Υπενθύμιση κάθε πόσα λεπτά (1–60)" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" maxLength={2} />
    <Button label="Αποθήκευση διαστήματος" variant="main" icon="checkmark" disabled={!ready} busy={busy} onPress={() => onSave(Number(minutes))} />
  </>;
}
const styles = StyleSheet.create({
  auth: { padding: 22, gap: 14, maxWidth: 450, width: '100%', alignSelf: 'center', backgroundColor: color.surface,
    borderRadius: 22, borderWidth: 1, borderColor: color.line },
  authIcon: { width: 49, height: 49, borderRadius: 13, backgroundColor: color.lime, alignItems: 'center', justifyContent: 'center' },
  authTitle: { fontSize: 33, fontWeight: '900', letterSpacing: -1 },
  hint: { color: color.muted, fontSize: 13, lineHeight: 18 },
  label: { fontWeight: '700', fontSize: 13 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  option: { borderWidth: 1, borderColor: color.lineStrong, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 9 },
  avatarOption: { borderWidth: 1, borderColor: color.lineStrong, padding: 2, borderRadius: 24 },
  selected: { borderColor: color.lime, backgroundColor: '#283020' },
});
