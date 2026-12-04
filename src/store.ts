import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { errorLabel, fetchSnapshot, supabase } from './backend';
import { demoStorage, loadDemo, makeDemo, saveDemo } from './demo';
import { empty, type Snapshot } from './model';
import { syncPush, watchToken } from './push';

export function useStore() {
  const [session, setSession] = useState<Session | null>(null);
  const [demoUser, setDemoUser] = useState('eleni');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Snapshot>(() => supabase ? empty : makeDemo());
  const [problem, setProblem] = useState('');
  const [pushState, setPushState] = useState<'active' | 'disabled' | 'unavailable'>('unavailable');
  const latest = useRef(data);
  const request = useRef(0);
  const userId = supabase ? session?.user.id ?? '' : demoUser;

  const replace = useCallback((snapshot: Snapshot) => {
    latest.current = snapshot;
    setData(snapshot);
  }, []);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    try {
      const result = await (supabase ? fetchSnapshot() : loadDemo());
      if (current === request.current) { replace(result); setProblem(''); }
    } catch (error) {
      if (current === request.current) setProblem(errorLabel(error));
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [replace]);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      void refresh();
      const reload = (event: StorageEvent) => { if (event.key === demoStorage) void refresh(); };
      if (Platform.OS === 'web') window.addEventListener('storage', reload);
      return () => { if (Platform.OS === 'web') window.removeEventListener('storage', reload); };
    }
    const { data: subscription } = client.auth.onAuthStateChange((_event, next) => setSession(next));
    void client.auth.getSession().then(({ data: result, error }) => {
      if (error) setProblem(errorLabel(error));
      setSession(result.session);
      setLoading(false);
    }).catch((error) => { setProblem(errorLabel(error)); setLoading(false); });
    return () => subscription.subscription.unsubscribe();
  }, [refresh]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    if (!userId) {
      ++request.current;
      replace(empty);
      return;
    }
    setLoading(true);
    void refresh();
    let pending: ReturnType<typeof setTimeout>;
    const changed = () => { clearTimeout(pending); pending = setTimeout(() => { void refresh(); }, 120); };
    const channel = client.channel(`dashboard:${userId}`);
    for (const table of ['meetings', 'meeting_members', 'group_members', 'profiles']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, changed);
    }
    channel.subscribe((status) => { if (status === 'SUBSCRIBED') changed(); });
    const checkPush = () => { void syncPush().then(setPushState).catch(() => setPushState('unavailable')); };
    checkPush();
    const stopToken = watchToken(setPushState);
    const onActive = () => {
      if (AppState.currentState === 'active') {
        if (Platform.OS !== 'web') client.auth.startAutoRefresh();
        void refresh();
        checkPush();
      } else if (Platform.OS !== 'web') client.auth.stopAutoRefresh();
    };
    const appEvents = AppState.addEventListener('change', onActive);
    const reconcile = setInterval(() => {
      const foreground = Platform.OS === 'web' ? document.visibilityState === 'visible' : AppState.currentState === 'active';
      if (foreground) void refresh();
    }, 15_000);
    onActive();
    return () => {
      ++request.current;
      clearTimeout(pending);
      clearInterval(reconcile);
      stopToken();
      appEvents.remove();
      void client.removeChannel(channel);
    };
  }, [userId, refresh, replace]);

  async function changeDemo(update: (value: Snapshot) => Snapshot) {
    const snapshot = update(latest.current);
    replace(snapshot);
    await saveDemo(snapshot);
  }

  return { data, userId, setDemoUser, loading, problem, refresh, changeDemo, pushState, setPushState };
}
