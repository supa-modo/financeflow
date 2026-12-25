import React, { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useAppStore } from "../../lib/AppStore";
import { biometricsReady } from "../../lib/biometrics";
import { requireThat } from "../../lib/ledger-schema";
import { colors } from "../../lib/theme";
import { MIN_PASSWORD_LENGTH } from "../../lib/validation";
import { Logo } from "../brand/logo";
import { AuthPage } from "./auth-page";
import { RestoreFlow } from "../restore-flow";
import { Button, Card, Field, Icon, Notice, T } from "../ui/kit";
import { useSave } from "../ui/sheet";

/** Covers the app while it is locked, so the page underneath is still there afterwards. */
export function LockScreen() {
  const {
    ledger,
    unlock,
    unlockWithFingerprint,
    resetWithFingerprint,
    eraseAll,
  } = useAppStore();
  const save = useSave();
  const [password, setPassword] = useState("");
  const [next, setNext] = useState("");
  const [fingerprint, setFingerprint] = useState(false);
  const [view, setView] = useState<"unlock" | "forgot" | "erase">("unlock");
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      BackHandler.exitApp();
      return true;
    });
    if (ledger.profile.biometric)
      biometricsReady().then(
        (ready) => {
          setFingerprint(ready);
          if (ready) void unlockWithFingerprint().catch(() => {});
        },
        () => {},
      );
    return () => listener.remove();
  }, []);
  const submit = () => save.run(() => unlock(password));
  const go = (to: typeof view) => {
    save.clear();
    setView(to);
  };
  return (
    <View
      accessibilityViewIsModal
      style={{ position: "absolute", inset: 0, backgroundColor: colors.white }}
    >
      <StatusBar style="dark" />
      <AuthPage top={65}>
          <Logo style={{ alignSelf: "center", marginBottom: 34 }} />
          {view === "unlock" ? (
            <>
              <View style={{ alignItems: "center", gap: 2, marginBottom: 10 }}>
                <T v="title" center>
                  Welcome back, {ledger.profile.name.split(" ")[0]}
                </T>
                <T center>Enter your password to see your money.</T>
              </View>
              <Card>
                <Field
                  label="Password"
                  secure
                  value={password}
                  onChangeText={setPassword}
                  autoComplete="current-password"
                  onSubmitEditing={() => void submit()}
                  returnKeyType="go"
                />
              </Card>
              <Notice message={save.error} />
              <Button
                label="Unlock"
                busy={save.busy}
                disabled={!password}
                onPress={() => void submit()}
              />
              {fingerprint ? (
                <Button
                  kind="soft"
                  icon="finger-print-outline"
                  label="Use fingerprint"
                  onPress={() => void save.run(unlockWithFingerprint)}
                />
              ) : null}
              <Button
                kind="plain"
                small
                label="Forgot password?"
                onPress={() => go("forgot")}
              />
            </>
          ) : view === "forgot" ? (
            <>
              <T v="title">Forgot your password?</T>
              {fingerprint ? (
                <>
                  <T>Choose a new one, then confirm with your fingerprint.</T>
                  <Card>
                    <Field
                      label="New password"
                      secure
                      value={next}
                      onChangeText={setNext}
                      hint={`At least ${MIN_PASSWORD_LENGTH} characters`}
                    />
                  </Card>
                  <Notice message={save.error} />
                  <Button
                    label="Set new password"
                    busy={save.busy}
                    disabled={!next}
                    onPress={() =>
                      void save.run(async () => {
                        requireThat(
                          next.length >= MIN_PASSWORD_LENGTH,
                          `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
                        );
                        await resetWithFingerprint(next);
                      })
                    }
                  />
                </>
              ) : (
                <T>
                  Your password is only on this phone, so it cannot be sent to
                  you. You can erase this phone’s copy and restore a backup, if
                  you know that backup’s password.
                </T>
              )}
              <Button
                kind="soft"
                label="Erase and start again"
                onPress={() => go("erase")}
              />
              <Button kind="plain" label="Back" onPress={() => go("unlock")} />
            </>
          ) : (
            <>
              <T v="title">Erase everything on this phone?</T>
              <T>
                All accounts, activity and bills on this phone are deleted. This
                cannot be undone. You can then restore a backup or start fresh.
              </T>
              <Notice message={save.error} />
              <Button
                kind="danger"
                label="Erase everything"
                busy={save.busy}
                onPress={() => void save.run(eraseAll)}
              />
              <Button kind="plain" label="Back" onPress={() => go("forgot")} />
            </>
          )}
      </AuthPage>
    </View>
  );
}

/** Shown when the saved data cannot be read. */
export function StorageProblem() {
  const { retry, eraseAll } = useAppStore();
  const save = useSave();
  const [view, setView] = useState<"start" | "restore" | "erase">("start");
  return (
    <AuthPage>
        <Logo style={{ alignSelf: "center", marginBottom: 14 }} />
        <T v="title">Your data could not be opened</T>
        {view === "start" ? (
          <>
            <T>
              Nothing has been deleted. Try again first. If it keeps happening,
              restore a backup.
            </T>
            <Button label="Try again" onPress={retry} />
            <Button
              kind="soft"
              label="Restore a backup"
              onPress={() => setView("restore")}
            />
            <Button
              kind="plain"
              label="Start again without it"
              onPress={() => setView("erase")}
            />
          </>
        ) : view === "restore" ? (
          <>
            <RestoreFlow />
            <Button
              kind="plain"
              label="Back"
              onPress={() => setView("start")}
            />
          </>
        ) : (
          <>
            <T>
              This deletes the data that could not be opened. It cannot be
              undone.
            </T>
            <Notice message={save.error} />
            <Button
              kind="danger"
              label="Delete and start again"
              busy={save.busy}
              onPress={() => void save.run(eraseAll)}
            />
            <Button
              kind="plain"
              label="Back"
              onPress={() => setView("start")}
            />
          </>
        )}
    </AuthPage>
  );
}
