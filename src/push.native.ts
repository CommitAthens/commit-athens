import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { rpc } from './backend';

type PushStatus = 'active' | 'disabled' | 'unavailable';

const tokenKey = 'poueisaire-push-token';
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export function watchPush(open: (meetingId: string) => void) {
  const handle = (response: Notifications.NotificationResponse | null) => {
    const id = response?.notification.request.content.data.meetingId;
    if (typeof id === 'string') {
      open(id);
      void Notifications.clearLastNotificationResponseAsync();
    }
  };
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  void Notifications.getLastNotificationResponseAsync().then(handle).catch(() => undefined);
  return () => subscription.remove();
}

export async function syncPush(ask = false, devicePushToken?: Notifications.DevicePushToken): Promise<PushStatus> {
  if (!Device.isDevice) return 'unavailable';
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId || Constants.executionEnvironment === 'storeClient') return 'unavailable';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('meetings', {
      name: 'Υπενθυμίσεις συναντήσεων', importance: Notifications.AndroidImportance.HIGH,
    });
  }
  let permissions = await Notifications.getPermissionsAsync();
  if (ask && !permissions.granted && permissions.canAskAgain) permissions = await Notifications.requestPermissionsAsync();
  if (!permissions.granted) {
    await unregisterPush();
    return 'disabled';
  }
  const token = (await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken })).data;
  const previous = await AsyncStorage.getItem(tokenKey);
  if (previous && previous !== token) await rpc('disable_push', { p_token: previous });
  await rpc('register_push', { p_token: token });
  await AsyncStorage.setItem(tokenKey, token);
  return 'active';
}

export async function unregisterPush() {
  const token = await AsyncStorage.getItem(tokenKey);
  if (!token) return;
  await rpc('disable_push', { p_token: token });
  await AsyncStorage.removeItem(tokenKey);
}

export function watchToken(update: (status: PushStatus) => void) {
  const subscription = Notifications.addPushTokenListener((deviceToken) => {
    void syncPush(false, deviceToken).then(update).catch(() => update('unavailable'));
  });
  return () => subscription.remove();
}
