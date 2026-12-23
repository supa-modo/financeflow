import React from "react";
import { useRouter } from "expo-router";
import { Sheet } from "./workspace";

export function RouteSheet({ title, subtitle, children }: { title: string; subtitle?: string; children: (close: () => void) => React.ReactNode }) {
  const router = useRouter();
  const close = () => router.canGoBack() ? router.back() : router.replace("/home");
  return <Sheet open title={title} subtitle={subtitle} close={close}>{children(close)}</Sheet>;
}
