import { requireOptionalNativeModule, type NativeModule } from "expo";

type Events = { onInboxChange: () => void };
declare class FinanceflowDevice extends NativeModule<Events> {
  derive(password: string, salt: string, rounds: number): Promise<string>;
  seal(key: string, text: string): Promise<string>;
  open(key: string, sealed: string): Promise<string>;
  readMessages(since: number, senders: string[]): Promise<{ sender: string; body: string; at: number }[]>;
}

/** Null in Expo Go, on iOS and in the browser. */
export default requireOptionalNativeModule<FinanceflowDevice>("FinanceflowDevice");
