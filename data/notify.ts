// The only file that talks to the phone's notifications. What to say and when is decided in domain/reminders.ts.
import * as Notifications from 'expo-notifications';
import { comingReminders } from '../domain/reminders';
import { localDate, localTime, toDate } from './clock';
import type { Db } from './db';
import { getPlanToChange } from './plans';
import { getSettings } from './settings';

/** on: reminders can come. ask: the phone hasn't asked yet. off: only the phone's own Settings can turn them on. */
export type Permission = 'on' | 'ask' | 'off';

// Show a reminder even while the app is open, but without a sound.
Notifications.setNotificationHandler({
  handleNotification: async () =>
    ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const isOn = ({ granted, ios }: Notifications.NotificationPermissionsStatus) =>
  granted || ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

export async function getPermission(): Promise<Permission> {
  const answer = await Notifications.getPermissionsAsync();
  return isOn(answer) ? 'on' : answer.canAskAgain ? 'ask' : 'off';
}

/** Show the phone's own question. iPhone shows it only once, ever. True when the reader said yes. */
export async function askPermission(): Promise<boolean> {
  return isOn(await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  }));
}

async function sync(db: Db): Promise<void> {
  if ((await getPermission()) !== 'on') return;
  const now = new Date();
  const today = localDate(now);
  const plan = await getPlanToChange(db, today);
  const reminders = plan
    ? comingReminders(plan.state, plan.reminderTime, await getSettings(db), today, localTime(now), plan.speed, plan.habit)
    : [];

  // Cancel first: a reminder that is no longer true matters more than one that is a moment late.
  const ids = new Set(reminders.map((r) => r.id));
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (!ids.has(identifier)) await Notifications.cancelScheduledNotificationAsync(identifier);
  }
  for (const { id, date, time, title, body } of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: toDate(date, time) },
    });
  }
}

let last: Promise<void> = Promise.resolve();

/**
 * Make the waiting reminders match the plan. Call it when the app opens and after anything that changes the
 * plan, the pages read or the settings. Runs one at a time, and never fails: reading matters more than reminders.
 */
export function syncReminders(db: Db): Promise<void> {
  last = last.then(() => sync(db)).catch((e) => console.error('Reminders were not updated', e));
  return last;
}
