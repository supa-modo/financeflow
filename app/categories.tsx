import React, { useState } from "react";
import { CategoryMark } from "../components/marks";
import { Button, Card, Empty, Field, Icon, Notice, Press, Row, Section, T } from "../components/ui/kit";
import { Page } from "../components/ui/screen";
import { withSkeleton } from "../components/ui/skeleton";
import { Sheet, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { defaultCategories } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { colors } from "../lib/theme";
import { toast } from "../lib/toast";

function Categories() {
  const { ledger, dispatch } = useAppStore();
  const save = useSave();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const remove = (list: "categories" | "rules", id: string) => void dispatch({ type: "remove", list, id }).then(() => toast("Removed"));
  const bin = (label: string, onPress: () => void) => <Press accessibilityLabel={label} hitSlop={10} onPress={onPress}><Icon name="trash-outline" size={15} color={colors.faint} /></Press>;
  return <Page title="Categories and rules">
    <Section title="Your categories" action="Add" onAction={() => { save.clear(); setName(""); setAdding(true); }} style={{ marginTop: 4 }}><Card>{ledger.categories.length
      ? ledger.categories.map((item, index) => <Row key={item} last={index === ledger.categories.length - 1} left={<CategoryMark name={item} />} title={item} right={bin("Remove " + item, () => remove("categories", item))} />)
      : <Row title="None added yet" detail={`${defaultCategories.length} built-in categories are ready to use`} last />}</Card></Section>
    <Section title="Rules"><T style={{ marginTop: -4, marginBottom: 8, paddingHorizontal: 2 }}>When a message names one of these, FinanceFlow files it for you. Removing a rule does not change past activity.</T>
      <Card>{ledger.rules.length ? ledger.rules.map((rule, index) => <Row key={rule.id} last={index === ledger.rules.length - 1} left={<CategoryMark name={rule.category} />} title={rule.match} detail={rule.category + (rule.direction === 1 ? " · money in" : rule.direction === -1 ? " · money out" : "")} right={bin("Remove rule for " + rule.match, () => remove("rules", rule.id))} />)
        : <Empty icon="git-branch-outline" title="No rules yet" detail="Sort a payment that came from a message and FinanceFlow remembers it here." />}</Card></Section>
    <Sheet open={adding} title="New category" onClose={() => setAdding(false)}>
      <Card><Field label="Name" value={name} onChangeText={setName} autoFocus maxLength={40} /></Card>
      <Notice message={save.error} />
      <Button label="Add category" busy={save.busy} disabled={!name.trim()} onPress={() => void save.run(async () => {
        requireThat(!defaultCategories.some((item) => item.toLowerCase() === name.trim().toLowerCase()), "That category is already built in.");
        await dispatch({ type: "custom", list: "categories", name });
        setAdding(false);
      })} />
    </Sheet>
  </Page>;
}

export default withSkeleton(Categories, "list");
