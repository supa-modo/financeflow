import { useSyncExternalStore } from "react";

export type Tab = "home" | "accounts" | "plan" | "insights";
export type PlanView = "bills" | "budgets" | "income" | "goals";
let state: { tab: Tab; plan: PlanView } = { tab: "home", plan: "bills" };
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function setTab(tab: Tab, plan = state.plan) { state = { tab, plan }; listeners.forEach((listener) => listener()); }
export const useTabs = () => useSyncExternalStore(subscribe, () => state, () => state);
