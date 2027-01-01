import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button, Card, Empty, Section, T } from "../components/ui/kit";
import { Page } from "../components/ui/screen";
import { withSkeleton } from "../components/ui/skeleton";
import { useAppStore } from "../lib/AppStore";
import { dayOf, displayDate, timeOf } from "../lib/calendar";
import { toast } from "../lib/toast";

function Review() {
  const { ledger, dispatch } = useAppStore();
  const router = useRouter();
  const waiting = ledger.messages.filter(({ status }) => status === "review").sort((a, b) => b.at - a.at);
  return <Page title="Messages to check"><Section style={{ marginTop: 4, gap: 8 }}>
    {waiting.length ? <T>FinanceFlow could not tell for certain what these did to your money. Add the ones that count and ignore the rest.</T>
      : <Card><Empty icon="checkmark-done-outline" title="Nothing to check" detail="Messages FinanceFlow is not sure about will wait here." action="Go back" onAction={() => router.back()} /></Card>}
    {waiting.map((message) => <Card key={message.key} padded>
      <View style={{ flexDirection: "row", marginBottom: 4 }}><T v="heading" style={{ flex: 1 }}>{message.sender}</T><T v="meta">{displayDate(dayOf(message.at), { day: "numeric", month: "short" })}, {timeOf(message.at)}</T></View>
      <T selectable>{message.body}</T>
      <View style={{ flexDirection: "row", gap: 4, marginTop: 10 }}>
        <Button small label="Add it" onPress={() => router.push({ pathname: "/record", params: { messageKey: message.key } })} />
        <Button small kind="plain" label="Ignore" onPress={() => void dispatch({ type: "message", key: message.key, status: "ignored" }).catch((error: Error) => toast(error.message))} />
      </View>
    </Card>)}
  </Section></Page>;
}

export default withSkeleton(Review, "list");
