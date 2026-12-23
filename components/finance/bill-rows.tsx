import React from "react";
import { View } from "react-native";
import { Row, useMoney } from "./workspace";
import { Text } from "../Text";
import { displayDate, today } from "../../lib/calendar";
import { closed, type OccurrenceView } from "../../lib/bills";

export const periodLabel = (date: string) => displayDate(date, { month: "long", year: "numeric" });

export function BillRow({ item, onPress, last }: { item: OccurrenceView; onPress: () => void; last: boolean }) {
  const money = useMoney();
  const late = !closed(item) && item.due < today();
  const status = late && item.status === "partially paid" ? "Partially paid · overdue" : item.status[0]!.toUpperCase() + item.status.slice(1);
  return <Row icon="receipt-outline" title={item.title} last={last} onPress={onPress}
    detail={displayDate(item.due, { day: "numeric", month: "short" }) + " · " + item.category}
    trailing={<View className="max-w-[43%] items-end gap-1">
      <Text className="text-right text-sm font-bold text-ink">{money(item.status === "paid" ? item.paid : item.expected)}</Text>
      <Text className={`rounded-full px-2 py-0.5 text-right text-[10px] font-semibold ${late ? "bg-[#FEECEB] text-[#B42318]" : item.status === "paid" ? "bg-[#E8F8F0] text-[#067647]" : "bg-ice text-primary"}`}>{status}</Text>
    </View>} />;
}
