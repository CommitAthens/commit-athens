import type { ReactNode } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { avatars, type Profile } from './model';

export const color = {
  bg: '#100E17', surface: '#191623', raised: '#211D2E', panel: '#1C1828',
  line: '#302A41', lineStrong: '#3D3450', text: '#F6F2FF', muted: '#AEA5BE',
  faint: '#A198B2', lime: '#DDFD70', ink: '#1C2410', violet: '#B9A1FF', violetBg: '#2A2240',
  orange: '#FFC49D', danger: '#FFACB9',
};
export type IconName = keyof typeof Ionicons.glyphMap;
export function Icon({ name, size = 20, tint = color.muted }: { name: IconName; size?: number; tint?: string }) {
  return <Ionicons name={name} size={size} color={tint} aria-hidden />;
}
export function Txt({ style, ...props }: TextProps) {
  return <Text {...props} style={[ui.text, style]} />;
}
export function Avatar({ profile, size = 36 }: { profile?: Profile; size?: number }) {
  const tone = avatars[profile?.avatar ?? 'purple'];
  const initial = profile?.name.trim().charAt(0).toLocaleUpperCase('el-GR') ?? '?';
  return <View style={[ui.avatar, { height: size, width: size, borderRadius: size / 2, backgroundColor: tone.background }]}>
    <Txt style={{ color: tone.ink, fontSize: Math.round(size * .44), fontWeight: '800' }}>{initial}</Txt>
  </View>;
}
export function Button({ label, onPress, icon, variant = 'quiet', disabled, busy, style, small }: {
  label: string; onPress: () => void; icon?: IconName; variant?: 'main' | 'quiet' | 'outline' | 'danger' | 'saved';
  disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>; small?: boolean;
}) {
  const ink = variant === 'main' ? color.ink : variant === 'danger' ? color.danger : variant === 'saved' ? color.lime : color.text;
  return <Pressable accessibilityRole="button" disabled={disabled || busy} accessibilityState={{ disabled: !!disabled, busy }}
    onPress={onPress} style={({ pressed }) => [
      ui.button, small && ui.smallButton,
      variant === 'main' && ui.primary,
      variant === 'quiet' && ui.quiet,
      variant === 'outline' && ui.outline,
      variant === 'danger' && ui.outline,
      variant === 'saved' && ui.saved,
      pressed && { opacity: .8 },
      disabled && variant !== 'saved' && { opacity: .45 }, style,
    ]}>
    {busy ? <ActivityIndicator size="small" color={ink} />
      : icon && <Icon name={icon} tint={ink} size={small ? 16 : 21} />}
    <Txt style={{ color: ink, fontWeight: '800', fontSize: small ? 13 : 16, textAlign: 'center' }}>{label}</Txt>
  </Pressable>;
}
export function Input({ label, style, ...props }: TextInputProps & { label: string }) {
  return <View style={ui.field}>
    <Txt style={ui.fieldLabel}>{label}</Txt>
    <TextInput accessibilityLabel={label} placeholderTextColor={color.faint} selectionColor={color.violet}
      {...props} style={[ui.input, style]} />
  </View>;
}
export function Sheet({ title, children, onClose, visible }: {
  title: string; children: ReactNode; onClose: () => void; visible: boolean;
}) {
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <View style={ui.scrim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
      <View style={ui.sheet} accessibilityViewIsModal>
        <View style={ui.sheetHeader}>
          <Txt style={ui.sheetTitle}>{title}</Txt>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Κλείσιμο" style={ui.close}>
            <Icon name="close" tint={color.text} />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.sheetContent}>{children}</ScrollView>
      </View>
    </View>
  </Modal>;
}
export const ui = StyleSheet.create({
  text: { color: color.text, fontSize: 14 },
  muted: { color: color.muted, fontSize: 14, lineHeight: 21 },
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  button: { minHeight: 51, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexDirection: 'row',
    gap: 9, paddingVertical: 11, paddingHorizontal: 15 },
  smallButton: { minHeight: 40, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  primary: { backgroundColor: color.lime, borderWidth: 1, borderColor: '#E8FF99' },
  quiet: { backgroundColor: color.raised, borderWidth: 1, borderColor: color.line },
  outline: { borderWidth: 1, borderColor: color.lineStrong },
  saved: { backgroundColor: '#282D20', borderWidth: 1, borderColor: '#434C2D' },
  field: { gap: 7, flexShrink: 1 },
  fieldLabel: { fontWeight: '700', fontSize: 13, color: color.text },
  input: { minHeight: 47, borderRadius: 11, backgroundColor: color.bg, color: color.text,
    borderWidth: 1, borderColor: color.lineStrong, paddingHorizontal: 13, paddingVertical: 10, fontSize: 15 },
  scrim: { flex: 1, backgroundColor: '#090711CC', justifyContent: 'center', alignItems: 'center', padding: 18 },
  sheet: { borderRadius: 23, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: color.surface,
    width: '100%', maxWidth: 490, maxHeight: '90%' },
  sheetHeader: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  sheetTitle: { fontSize: 22, fontWeight: '800', flexShrink: 1 },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 11,
    backgroundColor: color.raised },
  sheetContent: { padding: 20, paddingTop: 12, gap: 14 },
});
