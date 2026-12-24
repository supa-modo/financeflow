import React from "react";
import { useRouter } from "expo-router";
import { RestoreFlow } from "../components/restore-flow";
import { Section } from "../components/ui/kit";
import { Page } from "../components/ui/screen";

export default function Restore() {
  const router = useRouter();
  return <Page title="Restore a backup"><Section style={{ marginTop: 6 }}><RestoreFlow onDone={() => router.dismissTo("/home")} /></Section></Page>;
}
