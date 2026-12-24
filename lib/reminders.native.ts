import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { addDays, addMonths, daysBetween, monthStart } from "./calendar";
import { closed, occurrences, revisionOn } from "./bills";
import { project } from "./ledger";
import type { Ledger } from "./ledger-schema";

const channelId = "financeflow-reminders";
const prefix = "financeflow:";
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
});

async function channel() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(channelId, { name: "FinanceFlow reminders", importance: Notifications.AndroidImportance.DEFAULT });
  }
}

export async function requestReminderPermission() {
  await channel();
  return (await Notifications.getPermissionsAsync()).granted || (await Notifications.requestPermissionsAsync()).granted;
}

export async function syncReminders(ledger: Ledger, date: string) {
  const permitted = ledger.profile.reminders && (await Notifications.getPermissionsAsync()).granted;
  const planned = new Map<string, { at: Date; body: string }>();
  const plan = (key: string, day: string, body: string) => {
    const at = new Date(day + "T09:00:00+03:00");
    if (+at > Date.now()) planned.set(prefix + key, { at, body });
  };
  if (permitted) {
    await channel();
    const bills = new Map(ledger.bills.map((bill) => [bill.id, bill]));
    for (const item of occurrences(ledger, date, addDays(date, 90), date)) {
      const bill = bills.get(item.billId);
      const revision = bill ? revisionOn(bill, item.due) : undefined;
      if (closed(item) || revision?.status !== "active") continue;
      revision.details.reminders.forEach((offset) => plan(item.id + ":" + offset, addDays(item.due, -offset), "A bill is coming due. Open FinanceFlow to review it."));
    }
    const { freshnessDays, monthlyReview } = ledger.profile;
    if (freshnessDays) {
      const { last } = project(ledger, date);
      ledger.accounts.filter((account) => !account.archived).forEach((account) => {
        const snapshot = last.get(account.id);
        if (!snapshot) return;
        const remaining = freshnessDays - daysBetween(snapshot.date, date);
        // Anchor overdue reminders to the check-in date so foregrounding never reschedules them for tomorrow.
        if (remaining >= 0) plan("balance:" + account.id, addDays(snapshot.date, freshnessDays), "An account balance is ready for a check-in.");
      });
    }
    if (monthlyReview) [1, 2, 3].forEach((offset) => {
      const day = addMonths(monthStart(date), offset);
      plan("review:" + day, day, "Your monthly finance review is ready.");
    });
  }
  const next = new Map([...planned].sort((a, b) => +a[1].at - +b[1].at).slice(0, 48));
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  for (const item of existing) {
    if (!item.identifier.startsWith(prefix)) continue;
    const slot = next.get(item.identifier);
    if (slot && item.content.data?.scheduledAt === slot.at.toISOString()) next.delete(item.identifier);
    else await Notifications.cancelScheduledNotificationAsync(item.identifier);
  }
  for (const [identifier, { at, body }] of next) {
    await Notifications.scheduleNotificationAsync({
      identifier, content: { title: "FinanceFlow", body, data: { scheduledAt: at.toISOString() } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId },
    });
  }
  return !ledger.profile.reminders || permitted;
}
