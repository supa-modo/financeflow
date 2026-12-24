/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, dayOf, today } from "../lib/calendar";
import { occurrences } from "../lib/bills";
import { applyCommand, balanceSeries, project, readLedger, trackedTotal } from "../lib/ledger";
import { emptyLedger, type Ledger } from "../lib/ledger-schema";
import { connectMessages, detectAccounts, importMessages, openFromMessages, sortParty, unsorted } from "../lib/sms/import";
import { parseMessage, type RawMessage, type Txn } from "../lib/sms/parse";
import { sampleMessages } from "../lib/sms/samples";

// Every message here is invented. Never add a real one: this repository is public.
const NOW = Date.now();
const MIN = 60_000;
const at = (minutesAgo: number) => NOW - minutesAgo * MIN;
const mpesa = (body: string, minutesAgo = 0): RawMessage => ({ sender: "MPESA", body, at: at(minutesAgo) });
const kcb = (body: string, minutesAgo = 0): RawMessage => ({ sender: "KCB", body, at: at(minutesAgo) });
const read = (raw: RawMessage) => parseMessage(raw) as Txn;
let counter = 0;
const id = () => "id" + ++counter;

const start = addDays(today(), -5);
const open = (ledger: Ledger, key: string, balance: number, source: string | null, type: "mobile-money" | "bank" | "cash" | "money-market" = "bank", hint = "") => {
  const next = applyCommand(ledger, { type: "save-account", input: { name: key, provider: "", type, label: "", note: "", includeInTotal: true }, balance, date: start }, key);
  return source ? applyCommand(next, { type: "link-sms", accountId: key, link: { source, hint } }, "x") : next;
};
const wallet = (balance: number) => open(emptyLedger, "wallet", balance, "mpesa", "mobile-money");
const send = (ref: string, amount: string, to: string, balance: string, fee = "0.00") =>
  `${ref} Confirmed. Ksh${amount} sent to ${to} on 2/1/26 at 1:30 PM. New M-PESA balance is Ksh${balance}. Transaction cost, Ksh${fee}. Amount you can transact within the day is 499,500.00.`;
const pay = (ref: string, amount: string, to: string, balance: string) =>
  `${ref} Confirmed. Ksh${amount} paid to ${to}. on 2/1/26 at 1:23 PM.New M-PESA balance is Ksh${balance}. Transaction cost, Ksh0.00.`;
const receive = (ref: string, amount: string, from: string, balance: string) =>
  `${ref} Confirmed.You have received Ksh${amount} from ${from} on 2/1/26 at 1:23 PM  New M-PESA balance is Ksh${balance}. Separate personal and business funds through Pochi la Biashara on *334#.`;
const balanceOf = (ledger: Ledger, key: string) => project(ledger).balances.get(key);

test("M-Pesa messages of each kind are read", () => {
  const cases: [string, Partial<Txn>][] = [
    [receive("TSA1B2C3D4", "300.00", "ALEX MOCKTON 0700000101", "1,000.00"), { direction: 1, amount: 30_000, balance: 100_000, party: "ALEX MOCKTON", ref: "TSA1B2C3D4", kind: "payment" }],
    [pay("TSB2C3D4E5", "701.00", "SAMPLE MART FEDHA", "299.00"), { direction: -1, amount: 70_100, balance: 29_900, party: "SAMPLE MART FEDHA" }],
    [send("TSD4E5F6G7", "500.00", "SAM PLEPERSON 0700000102", "1,500.00", "7.00"), { direction: -1, amount: 50_000, fee: 700, party: "SAM PLEPERSON" }],
    ["TSC3D4E5F6 Confirmed. Ksh100.00 sent to DEMO POWER for account 12345678 on 2/1/26 at 1:30 PM New M-PESA balance is Ksh199.00. Transaction cost, Ksh0.00.", { party: "DEMO POWER", partyAccount: "12345678", balance: 19_900 }],
    ["TSE5F6G7H8 Confirmed.on 4/1/26 at 12:15 AMWithdraw Ksh2,000.00 from 000111 - DEMO AGENT SHOP Main Street New M-PESA balance is Ksh500.00. Transaction cost, Ksh29.00.", { kind: "withdraw", amount: 200_000, fee: 2_900, balance: 50_000, direction: -1 }],
    ["TSF6G7H8J9 Confirmed. On 4/1/26 at 10:00 AM Give Ksh1,000.00 cash to DEMO AGENT SHOP New M-PESA balance is Ksh1,500.00.", { kind: "deposit", direction: 1, amount: 100_000 }],
    ["TSG7H8J9K1 confirmed.You bought Ksh50.00 of airtime on 4/1/26 at 11:00 AM.New M-PESA balance is Ksh1,450.00. Transaction cost, Ksh0.00.", { kind: "airtime", amount: 5_000, direction: -1 }],
    ["TSJ9K1L2M3 Confirmed. Ksh2,000.00 transferred to M-Shwari account on 5/1/26 at 8:00 AM. M-PESA balance is Ksh293.00 .New M-Shwari saving account balance is Ksh12,000.00. Transaction cost Ksh.0.00", { kind: "savings", direction: -1, balance: 29_300, other: { source: "mshwari", balance: 1_200_000 } }],
    ["TSK1L2M3N4 Confirmed. Ksh500.00 transferred from M-Shwari account on 5/1/26 at 9:00 AM. M-Shwari balance is Ksh11,500.00 .M-PESA balance is Ksh793.00 .Transaction cost Ksh.0.00", { kind: "savings", direction: 1, balance: 79_300, other: { source: "mshwari", balance: 1_150_000 } }],
    ["TSH8J9K1L2 Confirmed. Ksh 707.00 from your M-PESA has been used to fully pay your outstanding Fuliza M-PESA. Available Fuliza M-PESA limit is Ksh 5,000.00. M-PESA balance is Ksh2,293.00.", { kind: "fuliza-repay", direction: -1, amount: 70_700, balance: 229_300 }],
    ["TSL2M3N4P5 Confirmed. Your loan repayment of Ksh3,100.00 to KCB M-PESA has been received on 6/1/26 at 7:30 PM. New M-PESA balance is Ksh400.00.", { kind: "loan", amount: 310_000, direction: -1 }],
    ["TSN4P5Q6R7 Confirmed. Reversal of transaction TSB2C3D4E5 has been successfully reversed on 7/1/26 at 10:10 AM and Ksh701.00 is credited to your M-PESA account. New M-PESA account balance is Ksh2,601.00.", { kind: "reversal", direction: 1, amount: 70_100, reverses: "TSB2C3D4E5", balance: 260_100 }],
  ];
  for (const [body, expected] of cases) {
    const result = read(mpesa(body));
    assert.equal(result.type, "txn", body);
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(result[key as keyof Txn], value, key + " in: " + body);
  }
});

test("notices that move no money are ignored, and unknown senders are never read", () => {
  for (const body of ["Failed. Insufficient funds in your M-PESA account to send Ksh5,000.00.", "Dear customer, your Fuliza M-PESA of Ksh 707.00 is due on 03/02/2026. Pay now to keep your limit.",
    "TSQ6R7S8T9 Confirmed. Your account balance was: M-PESA Account : Ksh2,301.00 Business Account : Ksh0.00 on 7/1/26 at 12:00 PM. Transaction cost, Ksh0.00."]) {
    assert.equal(parseMessage(mpesa(body))?.type, "ignore", body);
  }
  assert.equal(parseMessage(kcb("KES 9,000.00 transaction made on KCB card 4000***0042 at SAMPLE STORE on 25/01/2026 11:00 was declined. Insufficient funds."))?.type, "ignore");
  assert.equal(parseMessage(kcb("Your OTP is 123456 for a payment of KES 500.00. Do not share it."))?.type, "ignore");
  assert.equal(parseMessage({ sender: "0700000000", body: send("TSD4E5F6G7", "500.00", "SCAM", "0.00"), at: NOW }), null);
  assert.equal(parseMessage(mpesa("TSS8T9U1V2 Confirmed. Ksh1,000.00 converted to reward points on 8/1/26 at 7:00 PM. New M-PESA balance is Ksh1,051.00."))?.type, "review");
});

test("bank messages are read", () => {
  const cases: [string, string, Partial<Txn>][] = [
    ["KCB", "Dear Customer, your acc 1234567890 has been credited KES 8,940.00 Direct Credits at KCB DATA PROCESSING CENTRE at 10:08:05 on 06 NOV 2026. For any queries call KCB on  +254700000000", { direction: 1, amount: 894_000, hint: "7890", party: "Direct Credits" }],
    ["KCB", "Dear JANE, your KCB A/C ****1234 has been debited with KES 2,000.00 to JOHN KAMAU on 26/10/2026 at 9:15 PM. Ref: KCB0000000004. Avail Bal KES 9,000.00", { direction: -1, amount: 200_000, balance: 900_000, hint: "1234", party: "JOHN KAMAU", ref: "KCB0000000004" }],
    ["KCB", "KES 325.00 transaction made on KCB card 4000***0042 at SAMPLE CAFE on 23/01/2026 15:32. Avail balance KES 12,000.00", { direction: -1, amount: 32_500, balance: 1_200_000, party: "SAMPLE CAFE" }],
    ["KCB", "Completed. Your SEND TO M-PESA request of KES 3,000.00 from 1100000000 to 254700000101 - ALEX MOCKTON at 2026-01-26 09:15:00 AM has been processed. M-PESA REF: TSW3X4Y5Z6. Transaction cost KES 33.00.", { direction: -1, amount: 300_000, fee: 3_300, party: "ALEX MOCKTON", ref: "TSW3X4Y5Z6" }],
    ["KCB", "Dear JANE AKINYI DOE, KES 12000.00 was debited from your KCB account to repay your KCB Salary Advance 100000001. The loan has been partially paid. Your loan balance is KES 48500.25, next instalment is due on 15/12/2026.", { kind: "loan", direction: -1, amount: 1_200_000, balance: undefined }],
    ["Equity Bank", "Your transaction of Kshs. 200.0  has been credited to  254700000001  JANE DOE. Ref.  EQA0000000000001. MPESA Ref.  TJA0000001 on  26/10/2026 at 09:15:30.", { direction: -1, amount: 20_000, party: "JANE DOE" }],
    ["EQUITYBANK", "You have received 2000.00 KES from EXAMPLE TRADERS 0********1111 to your Equity account 0********1234. Ref. EQB0000000000002 on 12 Sep 2026 at 14:05 EAT", { direction: 1, amount: 200_000, party: "EXAMPLE TRADERS", hint: "1234" }],
    ["CoopBank", "Dear ALEX, Card CASH transaction dated 31-OCT-2026 17:47:25 of KES 40000  EXAMPLEBRANCH001>NAIROBI KE Was Successful.Enquiries 0000000000.", { kind: "withdraw", amount: 4_000_000, direction: -1 }],
    ["CoopBank", "Dear JANE DOE, you have sent Ksh. 60.0 to SAMPLE COMMUNITY CHURCH for 12345 on 10/25/2026 at 11:03:49. MPESA Ref. MPX00000002.", { direction: -1, amount: 6_000, party: "SAMPLE COMMUNITY CHURCH" }],
    ["I&M", "Dear Customer, your account 0000****001 has been debited with KES 2,500.00 on 26-Oct-2026 14:05. Ref: IMB000000001. Avail. bal KES 10,000.00.", { direction: -1, amount: 250_000, balance: 1_000_000, hint: "001", party: "" }],
    ["I&M", "Dear Customer, your account 0000****001 has been credited with KES 45,000.00 on 28-Oct-2026 08:30. Ref: IMB000000002. Avail. bal KES 55,000.00.", { direction: 1, amount: 4_500_000, balance: 5_500_000 }],
  ];
  for (const [sender, body, expected] of cases) {
    const result = read({ sender, body, at: NOW });
    assert.equal(result?.type, "txn", body);
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(result[key as keyof Txn], value, key + " in: " + body);
  }
  assert.equal(parseMessage({ sender: "I&M", body: "Dear Customer, your account 0000****002 has been credited with EUR 2,000.00 on 03-Nov-2026 09:00. Ref: IMB000000003. Avail. bal EUR 2,450.00.", at: NOW })?.type, "review");
  assert.equal(parseMessage({ sender: "CoopBank", body: "Dear JANE, You have received Kes 45000 on your M-pesa from SAMPLE COMMUNITY CHURCH.Bank Ref:CBK000000000001.Mpesa Ref:MPX00000001.", at: NOW })?.type, "ignore");
});

test("an import updates balances, fees and categories, and repeating it changes nothing", () => {
  const raws = [
    mpesa(receive("AAAAAAAA01", "1,000.00", "SAMPLE FRIEND 0700000101", "2,000.00"), 30),
    mpesa(send("AAAAAAAA02", "500.00", "DEMO TAXI UBER", "1,493.00", "7.00"), 20),
    mpesa(pay("AAAAAAAA03", "93.00", "UNKNOWN TILL", "1,400.00"), 10),
  ];
  const first = importMessages(wallet(100_000), [...raws].reverse(), id);
  assert.equal(first.posted, 3);
  assert.equal(balanceOf(first.ledger, "wallet"), 140_000);
  assert.deepEqual(project(first.ledger).movements.map(({ kind, amount, category }) => [kind, amount, category]),
    [["expense", -9_300, ""], ["expense", -700, "Fees"], ["expense", -50_000, "Transport"], ["money-in", 100_000, ""]]);
  assert.equal(first.toSort, 2);
  const again = importMessages(first.ledger, raws, id);
  assert.equal(again.posted, 0);
  assert.deepEqual(again.ledger.entries, first.ledger.entries);
  assert.deepEqual(readLedger(JSON.parse(JSON.stringify(first.ledger))).entries, JSON.parse(JSON.stringify(first.ledger.entries)));
});

test("a missed message shows as an unclassified difference and the balance follows the phone", () => {
  const { ledger } = importMessages(wallet(100_000), [mpesa(pay("BBBBBBBB01", "100.00", "DEMO KIOSK", "600.00"), 5)], id);
  assert.equal(balanceOf(ledger, "wallet"), 60_000);
  assert.deepEqual(project(ledger).movements.map(({ kind, amount }) => [kind, amount]), [["expense", -10_000], ["unclassified", -30_000]]);
});

test("a payment already typed in is matched and not counted twice", () => {
  const manual = applyCommand(wallet(100_000), { type: "record", accountId: "wallet", date: today(), kind: "expense", category: "Food", amount: 25_000, direction: -1, note: "Lunch" }, "manual");
  const { ledger, posted } = importMessages(manual, [mpesa(pay("CCCCCCCC01", "250.00", "DEMO KITCHEN", "750.00"), 5)], id);
  assert.equal(posted, 1);
  assert.equal(balanceOf(ledger, "wallet"), 75_000);
  assert.equal(project(ledger).movements.length, 1);
  assert.equal(ledger.entries.find((entry) => entry.id === "manual")?.ref, "CCCCCCCC01");
});

test("a typed-in payment gains the fee it was missing", () => {
  const manual = applyCommand(wallet(100_000), { type: "record", accountId: "wallet", date: today(), kind: "expense", category: "Family", amount: 50_000, direction: -1, note: "" }, "manual");
  for (const minutes of [5, -1]) {
    const { ledger } = importMessages(manual, [mpesa(send("CCCCCCCC02", "500.00", "SAM PLEPERSON 0700000102", "493.00", "7.00"), minutes)], id);
    assert.equal(balanceOf(ledger, "wallet"), 49_300);
    assert.deepEqual(project(ledger).movements.map(({ kind, amount }) => [kind, amount]).sort(), [["expense", -50_000], ["expense", -700]]);
  }
});

test("a message older than a check-in slots in before it", () => {
  const checked = applyCommand(wallet(100_000), { type: "check-in", accountId: "wallet", date: today(), balance: 90_000, expected: 100_000,
    splits: [{ kind: "unclassified", category: "", amount: 10_000 }], note: "" }, "check");
  const { ledger } = importMessages(checked, [mpesa(pay("DDDDDDDD01", "100.00", "DEMO KIOSK", "900.00"), 1)], id);
  assert.equal(balanceOf(ledger, "wallet"), 90_000);
  assert.deepEqual(project(ledger).movements.map(({ kind, amount }) => [kind, amount]), [["expense", -10_000]]);
});

test("money moved between two linked accounts becomes one transfer, in either order", () => {
  const out = mpesa("EEEEEEEE01 Confirmed. Ksh2,000.00 sent to KCB Paybill AC for account 1234567890 on 2/1/26 at 1:30 PM New M-PESA balance is Ksh2,980.00. Transaction cost, Ksh20.00.", 10);
  const into = (minutes: number) => kcb("Dear Customer, your acc 1234567890 has been credited KES 2,000.00 Mobi at KCB DATA PROCESSING CENTRE at 19:45:10 on 05 NOV 2026. For any queries call KCB on  +254700000000", minutes);
  for (const minutes of [8, 12]) {
    const two = open(wallet(500_000), "kcb", 100_000, "kcb");
    const { ledger, posted } = importMessages(two, [out, into(minutes)], id);
    assert.equal(posted, 2);
    assert.equal(balanceOf(ledger, "wallet"), 298_000);
    assert.equal(balanceOf(ledger, "kcb"), 300_000);
    assert.deepEqual(project(ledger).movements.map(({ kind, amount }) => [kind, amount]).sort(), [["expense", -2_000], ["transfer", 200_000]]);
  }
});

test("someone else's account at the same bank stays a payment", () => {
  const two = open(wallet(500_000), "kcb", 100_000, "kcb", "bank", "7890");
  const { ledger } = importMessages(two, [mpesa("EEEEEEEE02 Confirmed. Ksh2,000.00 sent to KCB Paybill AC for account 5555550001 on 2/1/26 at 1:30 PM New M-PESA balance is Ksh3,000.00. Transaction cost, Ksh0.00.", 10)], id);
  assert.equal(balanceOf(ledger, "kcb"), 100_000);
  assert.equal(project(ledger).movements[0]?.kind, "expense");
});

test("cash withdrawals fill the cash account and savings moves fill the savings account", () => {
  let ledger = open(wallet(1_000_000), "cash", 0, null, "cash");
  ledger = open(ledger, "mshwari", 0, "mshwari");
  const result = importMessages(ledger, [
    mpesa("FFFFFFFF01 Confirmed.on 4/1/26 at 12:15 AMWithdraw Ksh2,000.00 from 000111 - DEMO AGENT SHOP Main Street New M-PESA balance is Ksh7,971.00. Transaction cost, Ksh29.00.", 9),
    mpesa("FFFFFFFF02 Confirmed. Ksh1,000.00 transferred to M-Shwari account on 5/1/26 at 8:00 AM. M-PESA balance is Ksh6,971.00 .New M-Shwari saving account balance is Ksh1,000.00. Transaction cost Ksh.0.00", 8),
  ], id).ledger;
  assert.deepEqual(["wallet", "cash", "mshwari"].map((key) => balanceOf(result, key)), [697_100, 200_000, 100_000]);
  assert.equal(trackedTotal(result, today()), 997_100);
});

test("Fuliza cover is not income, whichever message arrives first", () => {
  const payment = mpesa(send("GGGGGGGG01", "1,000.00", "SAM PLEPERSON 0700000102", "0.00"), 5);
  const cover = (minutes: number) => mpesa("GGGGGGGG01 Confirmed. Fuliza M-PESA amount is Ksh 700.00. Access Fee charged Ksh 7.00. Total Fuliza M-PESA outstanding amount is Ksh707.00 due on 03/02/26. To check daily charges, Dial *234*0#OK Select Query Charges", minutes);
  for (const minutes of [4, 6]) {
    const { ledger } = importMessages(wallet(30_000), [payment, cover(minutes)], id);
    assert.equal(balanceOf(ledger, "wallet"), 0);
    assert.deepEqual(project(ledger).movements.map(({ kind, amount }) => [kind, amount]), [["expense", -100_000], ["correction", 70_000]]);
  }
});

test("a reversed payment stops counting as spending", () => {
  const { ledger } = importMessages(wallet(100_000), [mpesa(pay("HHHHHHHH01", "701.00", "SAMPLE MART", "299.00"), 9),
    mpesa("HHHHHHHH02 Confirmed. Reversal of transaction HHHHHHHH01 has been successfully reversed on 7/1/26 at 10:10 AM and Ksh701.00 is credited to your M-PESA account. New M-PESA account balance is Ksh1,000.00.", 5)], id);
  assert.equal(balanceOf(ledger, "wallet"), 100_000);
  assert.deepEqual(project(ledger).movements.map(({ kind }) => kind), ["correction", "correction"]);
});

test("a paybill that matches a bill's reference settles that bill", () => {
  const ledger = applyCommand(wallet(1_000_000), { type: "save-bill", input: { name: "Rent", category: "Housing", note: "", reference: "HOUSE7", preferredAccountId: "wallet",
    expected: 500_000, variable: false, firstDue: today(), end: null, repeat: "monthly", intervalDays: 30, reminders: [], incomeId: null } }, "rent");
  const result = importMessages(ledger, [mpesa("JJJJJJJJ01 Confirmed. Ksh5,000.00 sent to TEST LANDLORD for account HOUSE7 on 9/1/26 at 9:00 AM New M-PESA balance is Ksh5,000.00. Transaction cost, Ksh0.00.", 3)], id).ledger;
  assert.equal(occurrences(result, today(), today())[0]?.status, "paid");
  assert.equal(balanceOf(result, "wallet"), 500_000);
});

test("sorting one payment files the rest from the same place and is remembered", () => {
  const first = importMessages(wallet(100_000), [mpesa(pay("KKKKKKKK01", "100.00", "MAMA NJERI", "900.00"), 9), mpesa(pay("KKKKKKKK02", "50.00", "MAMA NJERI", "850.00"), 8)], id).ledger;
  assert.equal(unsorted(first).length, 2);
  const sorted = sortParty(first, "MAMA NJERI", -1, "Food", "rule");
  assert.equal(unsorted(sorted).length, 0);
  const next = importMessages(sorted, [mpesa(pay("KKKKKKKK03", "20.00", "MAMA NJERI", "830.00"), 1)], id).ledger;
  assert.equal(project(next).movements[0]?.category, "Food");
});

test("a second bank message for the same amount waits for review", () => {
  const { ledger, posted, review } = importMessages(open(emptyLedger, "kcb", 5_000_000, "kcb"), [
    kcb("Completed. Your SEND TO PESALINK request of KES 8,000.00 from 123****890 to 555****321 - JANE AKINYI DOE at 2026-11-06 10:15:00 AM has been processed successfully. Transaction cost KES 15.00.", 5),
    kcb("Dear Customer, your acc 1234567890 has been debited KES 8,000.00 Pesalink Outgoing at KCB DATA PROCESSING CENTRE at 10:12:30 on 06 NOV 2026.", 4)], id);
  assert.deepEqual([posted, review], [1, 1]);
  assert.equal(balanceOf(ledger, "kcb"), 4_198_500);
});

test("setup finds accounts and rebuilds their history from messages", () => {
  const raws = [
    mpesa(receive("LLLLLLLL01", "5,000.00", "SAMPLE BANK 1 500000", "7,000.00"), 3 * 1440),
    mpesa("LLLLLLLL02 Confirmed. Ksh1,000.00 transferred to M-Shwari account on 5/1/26 at 8:00 AM. M-PESA balance is Ksh6,000.00 .New M-Shwari saving account balance is Ksh3,000.00. Transaction cost Ksh.0.00", 2 * 1440),
    mpesa(pay("LLLLLLLL03", "500.00", "DEMO MART", "5,500.00"), 1440),
    { sender: "I&M", body: "Dear Customer, your account 0000****001 has been debited with KES 2,500.00 on 26-Oct-2026 14:05. Ref: IMB000000001. Avail. bal KES 10,000.00.", at: at(60) },
  ];
  const found = detectAccounts(raws);
  assert.deepEqual(found.map(({ source, hint, balance }) => [source, hint, balance]).sort(), [["im", "001", 1_000_000], ["mpesa", "", 550_000], ["mshwari", "", 300_000]]);
  const opened = openFromMessages(emptyLedger, [{ source: "mpesa", hint: "", name: "M-Pesa" }, { source: "im", hint: "001", name: "I&M" }], raws, at(10 * 1440), NOW, id);
  const { ledger, posted } = importMessages(opened, raws, id);
  assert.equal(posted, 4);
  const [wallet_, bank_] = ledger.accounts;
  assert.equal(balanceOf(ledger, wallet_!.id), 550_000);
  assert.equal(balanceOf(ledger, bank_!.id), 1_000_000);
  assert.equal(project(ledger).movements.filter(({ kind }) => kind === "unclassified").length, 0);
  assert.deepEqual(balanceSeries(ledger, [dayOf(at(3 * 1440)), dayOf(at(1440))], wallet_!.id), [700_000, 550_000]);
  assert.throws(() => openFromMessages(emptyLedger, [{ source: "kcb", hint: "", name: "KCB" }], raws, 0, NOW, id), /current balance/);
});

test("importing 3,000 messages stays quick", () => {
  const raws: RawMessage[] = [];
  let balance = 100_000_000;
  for (let i = 0; i < 3000; i += 1) {
    balance -= 10_000;
    raws.push(mpesa(pay("ZZ" + String(i).padStart(8, "0"), "100.00", "DEMO KIOSK " + (i % 40), (balance / 100).toFixed(2)), 3000 - i));
  }
  const begun = performance.now();
  const { ledger, posted } = importMessages(wallet(100_000_000), raws, id);
  const imported = performance.now() - begun;
  const again = performance.now();
  importMessages(ledger, raws.slice(-200), id);
  console.log("import", Math.round(imported) + "ms", "re-check", Math.round(performance.now() - again) + "ms");
  assert.equal(posted, 3000);
  assert.equal(balanceOf(ledger, "wallet"), balance);
  assert.ok(imported < 4000);
});

test("messages can be connected to an account that already exists", () => {
  const now = Date.now();
  const raws = [{ sender: "MPESA", at: now - 60_000, body: "SMPL000001 Confirmed. Ksh200.00 paid to SAMPLE SHOP. on 1/12/26 at 9:15 AM New M-PESA balance is Ksh800.00. Transaction cost, Ksh0.00." }];
  const opened = applyCommand(emptyLedger, { type: "save-account", input: { name: "Mine", provider: "M-Pesa", type: "mobile-money", label: "", note: "", includeInTotal: true }, balance: 100_000, date: dayOf(now - 5 * 86_400_000) }, "mine");
  const result = connectMessages(opened, [{ source: "mpesa", hint: "", name: "M-Pesa", accountId: "mine" }], raws, now - 30 * 86_400_000, now, id);
  assert.equal(result.posted, 1);
  assert.equal(result.ledger.accounts.length, 1);
  assert.equal(project(result.ledger).balances.get("mine"), 80_000);
  assert.equal(result.ledger.profile.smsEnabled, true);
});

test("the sample messages used in the browser preview all reconcile", () => {
  const raws = sampleMessages();
  const picks = detectAccounts(raws).map(({ source, hint, label, balance }) => ({ source, hint, name: label, balance }));
  const { ledger, review } = connectMessages(emptyLedger, picks, raws, 1, Date.now(), id);
  assert.equal(review, 1);
  const { balances } = project(ledger);
  detectAccounts(raws).forEach((item) => assert.equal(balances.get(ledger.accounts.find(({ sms }) => sms!.source === item.source)!.id), item.balance));
  assert.ok(readLedger(JSON.parse(JSON.stringify(ledger))));
});
