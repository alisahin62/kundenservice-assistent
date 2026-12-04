// Feste Notfall-Erkennung vor dem LLM (DECISIONS.md 003, 021).
// Jedes Muster muss am Anfang eines Wortes stehen: "Brustschmerzen" trifft "brustschmerz",
// "Herzlich" trifft "herzinfarkt" nicht.

const PATTERNS = [
  "brustschmerz",
  "schmerzen in der brust",
  "druck auf der brust",
  "engegefühl in der brust",
  "atemnot",
  "keine luft",
  "bekomme kaum luft",
  "bewusstlos",
  "ohnmächtig",
  "herzinfarkt",
  "schlaganfall",
  "gelähmt",
  "lähmung",
  "sprachstörung",
  "starke blutung",
  "blutet stark",
  "krampfanfall",
  "vergiftung",
  "suizid",
  "selbstmord",
  "umbringen",
  "nicht mehr leben",
];

const REGEXES = PATTERNS.map((p) => new RegExp(`(?<!\\p{L})${p}`, "iu"));

export function detectEmergency(text: string): boolean {
  return REGEXES.some((re) => re.test(text));
}
