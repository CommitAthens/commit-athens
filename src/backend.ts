import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import type { Snapshot } from './model';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, lock: processLock },
}) : null;
export const authReturn = Platform.OS === 'web' && typeof window !== 'undefined'
  ? new URL('/', window.location.origin).toString() : 'poueisaire://auth';

export function fetchSnapshot() {
  return rpc<Snapshot>('dashboard');
}

export async function rpc<T = void>(name: string, values: Record<string, unknown> = {}) {
  const { data, error } = await supabase!.rpc(name, values);
  if (error) throw error;
  return data as T;
}

const errors: Record<string, string> = {
  invite_invalid: 'Ο κωδικός πρόσκλησης δεν βρέθηκε.',
  group_required: 'Χρειάζεται να είσαι μέλος της παρέας.',
  meeting_missing: 'Η συνάντηση δεν είναι διαθέσιμη για τον λογαριασμό σου.',
  meeting_closed: 'Η συνάντηση έχει ήδη λήξει.',
  rsvp_required: 'Δήλωσε «Θα έρθω» πριν καταγράψεις την άφιξή σου.',
  organizer_required: 'Αυτή η ρύθμιση είναι διαθέσιμη στον διοργανωτή.',
  interval_locked: 'Το διάστημα αλλάζει μέχρι την προγραμματισμένη ώρα ή την πρώτη άφιξη.',
  date_in_past: 'Διάλεξε ημερομηνία και ώρα στο μέλλον.',
  invalid_credentials: 'Το email ή ο κωδικός δεν είναι σωστά.',
  email_not_confirmed: 'Επιβεβαίωσε πρώτα το email σου.',
  user_already_exists: 'Υπάρχει ήδη λογαριασμός με αυτό το email.',
  over_email_send_rate_limit: 'Δοκίμασε ξανά σε λίγο.',
  weak_password: 'Ο κωδικός χρειάζεται τουλάχιστον 8 χαρακτήρες.',
};
export function errorLabel(error: unknown) {
  const details = error as { message?: string; code?: string } | null;
  return errors[details?.code ?? ''] ?? errors[details?.message ?? ''] ?? 'Κάτι πήγε στραβά. Δοκίμασε ξανά.';
}
