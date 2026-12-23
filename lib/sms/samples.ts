import type { RawMessage } from "./parse";

/** An invented 60-day message history for the browser preview. The starting day moves with the calendar. */
export function sampleMessages(): RawMessage[] {
  const day = 86_400_000;
  const base = Math.floor(Date.now() / day) * day - 60 * day + 6 * 3_600_000;
  const list: RawMessage[] = [];
  let wallet = 18_500, bank = 142_000, savings = 40_000, serial = 0;
  const money = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const code = () => "SMP" + String((serial += 1)).padStart(7, "0");
  const when = (at: number) => { const d = new Date(at); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${String(d.getUTCFullYear()).slice(2)} at 9:15 AM`; };
  const add = (sender: string, at: number, body: string) => list.push({ sender, at, body });
  const pay = (at: number, amount: number, to: string, account?: string, fee = 0) => {
    wallet -= amount + fee;
    add("MPESA", at, `${code()} Confirmed. Ksh${money(amount)} ${account ? `sent to ${to} for account ${account}` : `paid to ${to}.`} on ${when(at)} New M-PESA balance is Ksh${money(wallet)}. Transaction cost, Ksh${money(fee)}.`);
  };
  const places: [string, number, number][] = [["NAIVAS SUPERMARKET", 2350, 5], ["JAVA HOUSE", 890, 9], ["UBER KENYA", 640, 3], ["MAMA NJERI", 180, 2], ["SHELL WESTLANDS", 3000, 11], ["QUICKMART", 1420, 8], ["GOODLIFE PHARMACY", 760, 19], ["KIOSK 24", 150, 4]];
  for (let i = 0; i < 60; i += 1) {
    const at = base + i * day;
    const date = new Date(at).getUTCDate();
    if (date === 28) {
      bank += 95_000;
      add("I&M", at, `Dear Customer, your account 0000****314 has been credited with KES 95,000.00 from SAMPLE EMPLOYER SALARY on 28-Nov-2026 08:30. Ref: IMB${String(i).padStart(9, "0")}. Avail. bal KES ${money(bank)}.`);
    }
    if (wallet < 9_000) {
      bank -= 20_000; wallet += 20_000;
      const ref = code();
      add("I&M", at + 60_000, `Dear Customer, your account 0000****314 has been debited with KES 20,000.00 to M-PESA on 26-Oct-2026 14:05. Ref: ${ref}. Avail. bal KES ${money(bank)}.`);
      add("MPESA", at + 120_000, `${ref} Confirmed.You have received Ksh20,000.00 from I&M BANK LIMITED 1 542542 on ${when(at)} New M-PESA balance is Ksh${money(wallet)}.`);
    }
    places.forEach(([name, amount, every], index) => { if (i % every === index % every) pay(at + (index + 3) * 3_600_000 / 2, amount + (i * 37) % 210, name); });
    if (date === 5) pay(at + 8 * 3_600_000, 3_000, "SAFARICOM HOME FIBRE", "0100200300");
    if (date === 12) pay(at + 9 * 3_600_000, 2_100, "KPLC PREPAID", "14200000000");
    if (i % 15 === 7) {
      wallet -= 2_500; savings += 2_500;
      add("MPESA", at + 10 * 3_600_000, `${code()} Confirmed. Ksh2,500.00 transferred to M-Shwari account on ${when(at)}. M-PESA balance is Ksh${money(wallet)} .New M-Shwari saving account balance is Ksh${money(savings)}. Transaction cost Ksh.0.00`);
    }
    if (i === 41) { wallet -= 1_000; add("MPESA", at + 11 * 3_600_000, `${code()} Confirmed. Ksh1,000.00 converted to reward points on ${when(at)}. New M-PESA balance is Ksh${money(wallet)}.`); }
  }
  return list;
}
