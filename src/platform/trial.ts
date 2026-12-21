import * as Notifications from 'expo-notifications';

/** A quiet heads-up two days before a free trial turns into a paid plan, if notifications are on. */
export async function trialReminder(trialDays: number) {
  const p = await Notifications.getPermissionsAsync();
  if (!p.granted || trialDays < 3) return;
  await Notifications.scheduleNotificationAsync({
    identifier: 'trial-ending',
    content: { title: 'Your Porchlight trial ends in 2 days', body: 'Keep Plus and do nothing, or cancel in your store settings before then.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: (trialDays - 2) * 86_400, repeats: false },
  });
}
