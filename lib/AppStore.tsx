import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { INITIAL_ACCOUNTS, type Account } from "./finance";

type NewAccount = Omit<Account, "id" | "previousBalance" | "lastVerifiedDaysAgo">;

type AppStore = {
  userName: string;
  accounts: Account[];
  signIn: (userName: string) => void;
  signOut: () => void;
  addAccount: (account: NewAccount) => Account;
};

const AppStoreContext = createContext<AppStore | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [userName, setUserName] = useState("there");
  const [accounts, setAccounts] = useState<Account[]>(INITIAL_ACCOUNTS);

  const signIn = useCallback((name: string) => setUserName(name), []);
  const signOut = useCallback(() => setUserName("there"), []);

  const addAccount = useCallback((input: NewAccount) => {
    const account: Account = {
      ...input,
      id: `acc-${Date.now()}`,
      previousBalance: input.balance,
      lastVerifiedDaysAgo: 0,
    };
    setAccounts((current) => [account, ...current]);
    return account;
  }, []);

  const value = useMemo(
    () => ({ userName, accounts, signIn, signOut, addAccount }),
    [userName, accounts, signIn, signOut, addAccount]
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStore {
  const store = useContext(AppStoreContext);
  if (!store) throw new Error("useAppStore must be used inside AppStoreProvider");
  return store;
}
