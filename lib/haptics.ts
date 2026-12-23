import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

const run = (work: () => Promise<void>) => { if (Platform.OS !== "web") work().catch(() => {}); };
export const tap = () => run(() => Haptics.selectionAsync());
export const success = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
export const failure = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
