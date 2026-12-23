import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { defaultCategories } from "../lib/ledger";
import { activeAccounts, type AccountView } from "../lib/view";
import { AccountMark, CategoryMark } from "./marks";
import { Button, Field, IconTile, Picker, T } from "./ui/kit";
import { colors } from "../lib/theme";
import { OptionSheet, Sheet, useSave } from "./ui/sheet";
import { useMoney } from "./ui/screen";

export function AccountField({ label = "Account", value, onChange, exclude, optional, none = "None", only }: {
  label?: string; value: string | null; onChange: (id: string | null) => void; exclude?: string | null; optional?: boolean; none?: string; only?: (account: AccountView) => boolean;
}) {
  const { ledger, date } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const accounts = activeAccounts(ledger, date).filter((account) => account.id !== exclude && (!only || only(account)));
  const chosen = ledger.accounts.find(({ id }) => id === value);
  return <>
    <Picker label={label} optional={optional} value={chosen?.name ?? (optional ? none : undefined)} placeholder="Choose an account" left={chosen ? <AccountMark account={chosen} size={26} /> : undefined} onPress={() => setOpen(true)} />
    <OptionSheet open={open} title={label} value={value ?? (optional ? "" : null)} onClose={() => setOpen(false)} onPick={(key) => onChange(key || null)}
      options={[...(optional ? [{ key: "", label: none, left: <IconTile square name="remove" size={36} color={colors.muted} tint={colors.fill} /> }] : []),
        ...accounts.map((account) => ({ key: account.id, label: account.name, detail: money(account.balance), left: <AccountMark account={account} size={36} /> }))]}
      footer={accounts.length ? undefined : <Button small kind="soft" icon="add" label="Add an account" onPress={() => { setOpen(false); router.push("/edit-account"); }} />} />
  </>;
}

const INCOME = ["Salary", "Side income", "Gift", "Interest"];

export function useCategories(kind: "in" | "out") {
  const { ledger } = useAppStore();
  const used = ledger.incomes.map(({ name }) => name);
  const names = kind === "in" ? [...used, ...INCOME, "Family", ...ledger.categories, "Other"] : [...defaultCategories.filter((name) => !INCOME.includes(name) && name !== "Other"), ...ledger.categories, "Other"];
  return [...new Set(names)];
}

export function CategorySheet({ kind, open, value, onClose, onPick, title = "Category" }: { kind: "in" | "out"; open: boolean; value?: string; onClose: () => void; onPick: (name: string) => void; title?: string }) {
  const { dispatch, ledger } = useAppStore();
  const names = useCategories(kind);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const save = useSave();
  const add = () => save.run(async () => {
    const clean = name.trim();
    const existing = [...names, ...ledger.categories].find((item) => item.toLowerCase() === clean.toLowerCase());
    if (!existing) await dispatch({ type: "custom", list: "categories", name: clean });
    onPick(existing ?? clean);
    setAdding(false);
    setName("");
  });
  return <>
    <OptionSheet search open={open} title={title} value={value} onClose={onClose} onPick={onPick}
      options={names.map((item) => ({ key: item, label: item, left: <CategoryMark name={item} size={34} /> }))}
      footer={<Button small kind="soft" icon="add" label="New category" onPress={() => { onClose(); setAdding(true); }} />} />
    <Sheet open={adding} title="New category" onClose={() => setAdding(false)}>
      <Field label="Name" value={name} onChangeText={setName} autoFocus maxLength={40} placeholder="For example, Church" onSubmitEditing={() => void add()} />
      {save.error ? <T v="label" color={colors.danger}>{save.error}</T> : null}
      <Button label="Add category" busy={save.busy} disabled={!name.trim()} onPress={() => void add()} />
    </Sheet>
  </>;
}

export function CategoryField({ kind, value, onChange, label = "Category", optional }: { kind: "in" | "out"; value: string; onChange: (name: string) => void; label?: string; optional?: boolean }) {
  const [open, setOpen] = useState(false);
  return <View>
    <Picker label={label} optional={optional} value={value || undefined} placeholder="Choose a category" left={value ? <CategoryMark name={value} size={26} /> : undefined} onPress={() => setOpen(true)} />
    <CategorySheet kind={kind} open={open} value={value} onClose={() => setOpen(false)} onPick={onChange} />
  </View>;
}

export function IncomeField({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const { ledger } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const chosen = ledger.incomes.find(({ id }) => id === value);
  return <>
    <Picker label="Paid from which income" optional value={chosen?.name ?? "Not decided"} left={<IconTile name="cash-outline" size={26} color="#12A150" tint={colors.successTint} />} onPress={() => setOpen(true)} />
    <OptionSheet open={open} title="Paid from which income" value={value ?? ""} onClose={() => setOpen(false)} onPick={(key) => onChange(key || null)}
      options={[{ key: "", label: "Not decided", icon: "remove-circle-outline" as const }, ...ledger.incomes.map((income) => ({ key: income.id, label: income.name, detail: money(income.expected) + " a month", icon: "cash-outline" as const }))]}
      footer={<Button small kind="soft" icon="add" label="Add an income" onPress={() => { setOpen(false); router.push("/income"); }} />} />
  </>;
}
