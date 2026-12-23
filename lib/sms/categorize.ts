import type { Rule } from "../ledger-schema";

const HINTS: [RegExp, string][] = [
  [/kplc|kenya power|tokens?\b/i, "Electricity"],
  [/nairobi (?:city )?water|\bwater\b|nawasco|wasco/i, "Water"],
  [/safaricom home|home fibre|zuku|faiba|jamii telecom|poa internet|liquid tele|starlink|mawingu/i, "Internet"],
  [/airtime|data bundle|safaricom (?:offers|data|post)|tingg|airtel(?! money)|telkom|\boffers\b/i, "Airtime & data"],
  [/naivas|quick ?mart|carrefour|majid|chandarana|cleanshelf|eastmatt|supermarket|grocer|mini ?mart|\bmart\b|greenspoon|butchery|market/i, "Groceries"],
  [/uber|bolt|little cab|faras|taxi|matatu|sacco bus|\bsgr\b|madaraka|parking|ntsa|transport|shuttle/i, "Transport"],
  [/total ?energies|\btotal\b|shell|rubis|\bola\b|petrol|filling station|service station|gas station|astrol|lexo/i, "Fuel"],
  [/java house|kfc|artcaffe|art caffe|cafe|coffee|restaurant|pizza|burger|chicken inn|galito|eatery|glovo|jumia food|bistro|kitchen|foods?\b|hotel/i, "Eating out"],
  [/netflix|spotify|showmax|dstv|multichoice|gotv|youtube|apple\.com|google|openai|icloud|canva/i, "Subscriptions"],
  [/pharmacy|chemist|hospital|clinic|medical|dental|\bsha\b|nhif|\bdr\b|optic/i, "Health"],
  [/school|university|college|academy|helb|fees\b/i, "Education"],
  [/landlord|apartment|rent\b|estate|properties|realtor|housing/i, "Housing"],
  [/insurance|jubilee|\bapa\b|britam general|assurance/i, "Insurance"],
  [/jumia|kilimall|\bshop\b|store|mall|fashion|boutique|electronics|miniso|text ?book centre/i, "Shopping"],
  [/cinema|imax|ticketsasa|mookh|bet(?:ika|pawa)|sportpesa|odibets|club\b|lounge|\bbar\b/i, "Entertainment"],
];
const INCOME_HINTS: [RegExp, string][] = [
  [/salary|payroll|direct credits?/i, "Salary"],
  [/interest|dividend/i, "Interest"],
];

export const normalParty = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const KEEP = /^(?:KRA|NTSA|SHA|NHIF|NSSF|DSTV|KFC|ATM|USA|UK|TV|HELB|KASNEB|CIC|ABC)$/;
/** Messages shout names in capitals. Initials such as KPLC stay as they are. */
export const properName = (value: string) => value.replace(/[A-Z][A-Z']+/g, (word) => (KEEP.test(word) || !/[AEIOUY]/.test(word) ? word : word[0] + word.slice(1).toLowerCase()));

export function ruleFor(rules: Rule[], party: string, direction: 1 | -1) {
  const name = " " + normalParty(party) + " ";
  return rules.filter((rule) => (rule.direction ?? direction) === direction && name.includes(" " + normalParty(rule.match) + " ")).sort((a, b) => b.match.length - a.match.length)[0];
}

/** Best guess, or "" when nothing fits. An empty category goes to the "to sort" list instead of being guessed. */
export function guessCategory(text: string, direction: 1 | -1) {
  return (direction === 1 ? INCOME_HINTS : HINTS).find(([pattern]) => pattern.test(text))?.[1] ?? "";
}
