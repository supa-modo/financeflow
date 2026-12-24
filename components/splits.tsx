import React from "react";
import { View } from "react-native";
import { minorFromText } from "../lib/ledger";
import { requireThat, type Classification, type Split } from "../lib/ledger-schema";
import { colors } from "../lib/theme";
import { CategoryField } from "./pickers";
import { AmountField, Button, Card, Cell, Chip, Chips, OnWhite, Press, T } from "./ui/kit";

export type Part = { kind: Classification; category: string; amount: string };
export const newPart = (): Part => ({ kind: "unclassified", category: "", amount: "" });
const UP: [Classification, string][] = [["money-in", "Income"], ["investment", "Interest or growth"], ["correction", "Correction"], ["unclassified", "Not sure"]];
const DOWN: [Classification, string][] = [["expense", "Spending"], ["investment", "Loss in value"], ["correction", "Correction"], ["unclassified", "Not sure"]];

/** One part takes the whole difference. With several, the last one takes what is left. */
export function toSplits(parts: Part[], difference: number): Split[] {
  let left = Math.abs(difference);
  return parts.map((part, index) => {
    const amount = index === parts.length - 1 ? left : minorFromText(part.amount) ?? 0;
    requireThat(amount > 0 && amount <= left, "Check the amount in each part.");
    left -= amount;
    return { kind: part.kind, category: part.kind === "money-in" || part.kind === "expense" ? part.category : "", amount };
  });
}

export function SplitEditor({ parts, onChange, difference, money }: { parts: Part[]; onChange: (parts: Part[]) => void; difference: number; money: (cents: number) => string }) {
  const set = (index: number, change: Partial<Part>) => onChange(parts.map((part, at) => (at === index ? { ...part, ...change } : part)));
  const given = parts.slice(0, -1).reduce((sum, { amount }) => sum + (minorFromText(amount) ?? 0), 0);
  return <View style={{ gap: 10 }}>
    {parts.map((part, index) => <Card key={index}>
      <Cell style={{ gap: 9 }}>
        {parts.length > 1 ? <View style={{ flexDirection: "row", alignItems: "center" }}><T v="label" bold style={{ flex: 1 }}>Part {index + 1}</T>
          <Press hitSlop={10} onPress={() => onChange(parts.filter((_, at) => at !== index))}><T v="label" color={colors.danger}>Remove</T></Press></View> : null}
        <OnWhite value={true}><Chips>{(difference > 0 ? UP : DOWN).map(([kind, label]) => <Chip key={kind} label={label} on={part.kind === kind} onPress={() => set(index, { kind, category: "" })} />)}</Chips></OnWhite>
        {parts.length > 1 && index === parts.length - 1 ? <T v="label" num>The rest: {money(Math.max(0, Math.abs(difference) - given))}</T> : null}
      </Cell>
      {part.kind === "money-in" || part.kind === "expense" ? <CategoryField kind={part.kind === "expense" ? "out" : "in"} value={part.category} onChange={(category) => set(index, { category })} /> : null}
      {index < parts.length - 1 ? <AmountField label="Amount" value={part.amount} onChange={(amount) => set(index, { amount })} /> : null}
    </Card>)}
    {parts.length < 6 ? <Button small kind="plain" icon="add" label="Split into parts" onPress={() => onChange([...parts, newPart()])} /> : null}
  </View>;
}
