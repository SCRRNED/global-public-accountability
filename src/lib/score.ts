// ============================================================================
// Public Damage Score — transparent, reproducible harm ranking derived ONLY
// from documented figures attached to decision records (initial vs. realized
// budget, documented losses, opportunity/debt costs, completion status).
// No number is invented: where a decision lacks cost data, the affected
// component is simply 0 and flagged via coverage counters.
//
// Per-decision damage points (higher = more damaging):
//   1. Budget overrun: clamp(overrunPct / 10, -5, 40) when both the initial
//      and realized USD budgets are documented. Underruns earn small credit.
//   2. Documented loss: documentedLossUSD + opportunityCostUSD +
//      debtInterestUSD, log-scaled: clamp(4*log10(loss) - 18, 0, 35).
//   3. Unfinished work: abandoned/cancelled +25, stalled +15, ongoing below
//      50% completion +8, completed below 100% pro-rata up to +10.
//
// A person's score is the SUM over their attributed decisions (total public
// harm), with the per-project average also reported. The UI displays the
// score as a negative number: the most negative = most damaging.
// ============================================================================
import type { Decision } from "@/data/types";

export interface DecisionDamage {
  decisionId: string;
  decision: Decision;
  /** Damage points for this decision (may be slightly negative = underrun credit). */
  points: number;
  overrunPoints: number;
  lossPoints: number;
  unfinishedPoints: number;
  /** (realized - initial) in USD when both are documented; null otherwise. */
  excessUSD: number | null;
  /** Budget overrun percentage; null when not computable. */
  overrunPct: number | null;
  /** documentedLoss + opportunityCost + debtInterest (USD, >= 0). */
  lossUSD: number;
  /** True when at least one monetary figure is documented. */
  hasCostData: boolean;
}

export interface PersonDamage {
  personId: string;
  /** Sum of per-decision damage points. Displayed negated as the score. */
  totalPoints: number;
  /** Total points / attributed decisions. */
  avgPoints: number;
  /** Sum of positive excesses (realized - initial) in USD. */
  excessUSD: number;
  /** Sum of signed excesses (underruns counted negative). */
  excessSignedUSD: number;
  /** Sum of documented losses in USD. */
  lossUSD: number;
  decisionCount: number;
  /** Decisions where both budgets are documented. */
  costedCount: number;
  worst: DecisionDamage | null;
  byDecision: DecisionDamage[];
}

export interface CountryDamage {
  countryId: string;
  totalPoints: number;
  excessUSD: number;
  lossUSD: number;
  decisionCount: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function decisionDamage(d: Decision): DecisionDamage {
  const initial = d.initialBudgetUSD && d.initialBudgetUSD > 0 ? d.initialBudgetUSD : null;
  const realized = d.realizedCostUSD && d.realizedCostUSD > 0 ? d.realizedCostUSD : null;

  let overrunPoints = 0;
  let excessUSD: number | null = null;
  let overrunPct: number | null = null;
  if (initial != null && realized != null) {
    overrunPct = ((realized - initial) / initial) * 100;
    excessUSD = realized - initial;
    overrunPoints = clamp(overrunPct / 10, -5, 40);
  }

  const lossUSD =
    Math.max(0, d.documentedLossUSD ?? 0) +
    Math.max(0, d.opportunityCostUSD ?? 0) +
    Math.max(0, d.debtInterestUSD ?? 0);
  const lossPoints = lossUSD > 0 ? clamp(4 * Math.log10(lossUSD) - 18, 0, 35) : 0;

  let unfinishedPoints = 0;
  const st: string = d.status;
  if (st === "cancelled" || st === "abandoned") unfinishedPoints = 25;
  else if (st === "stalled") unfinishedPoints = 15;
  else if (st === "ongoing" && d.completionPct != null && d.completionPct < 50) unfinishedPoints = 8;
  else if (st === "completed" && d.completionPct != null && d.completionPct < 100)
    unfinishedPoints = clamp((100 - d.completionPct) / 10, 0, 10);

  return {
    decisionId: d.id,
    decision: d,
    points: overrunPoints + lossPoints + unfinishedPoints,
    overrunPoints,
    lossPoints,
    unfinishedPoints,
    excessUSD,
    overrunPct,
    lossUSD,
    hasCostData: initial != null || realized != null || lossUSD > 0,
  };
}

export function personDamage(personId: string, decisions: Iterable<Decision>): PersonDamage {
  const mine = [...decisions].filter((d) => d.actorIds.includes(personId));
  const byDecision = mine.map(decisionDamage);
  const totalPoints = byDecision.reduce((s, x) => s + x.points, 0);
  const excessUSD = byDecision.reduce((s, x) => s + (x.excessUSD != null && x.excessUSD > 0 ? x.excessUSD : 0), 0);
  const excessSignedUSD = byDecision.reduce((s, x) => s + (x.excessUSD ?? 0), 0);
  const lossUSD = byDecision.reduce((s, x) => s + x.lossUSD, 0);
  const costedCount = byDecision.filter((x) => x.excessUSD != null).length;
  const worst = byDecision.length ? byDecision.reduce((a, b) => (b.points > a.points ? b : a)) : null;
  return {
    personId,
    totalPoints,
    avgPoints: mine.length ? totalPoints / mine.length : 0,
    excessUSD,
    excessSignedUSD,
    lossUSD,
    decisionCount: mine.length,
    costedCount,
    worst,
    byDecision,
  };
}

export type PersonSort = "total" | "average" | "excess";

export interface RankedPerson extends PersonDamage {
  personId: string;
}

/** Rank all persons who have at least one attributed decision. */
export function rankPersons(decisions: Iterable<Decision>, sort: PersonSort = "total"): RankedPerson[] {
  const all = [...decisions];
  const ids = new Set<string>();
  for (const d of all) for (const a of d.actorIds) ids.add(a);
  const ranked = [...ids].map((pid) => personDamage(pid, all));
  const key = (p: PersonDamage) =>
    sort === "average" ? p.avgPoints : sort === "excess" ? p.excessUSD / 1e9 : p.totalPoints;
  ranked.sort((a, b) => {
    const d = key(b) - key(a);
    if (d !== 0) return d;
    if (b.excessUSD !== a.excessUSD) return b.excessUSD - a.excessUSD;
    if (b.lossUSD !== a.lossUSD) return b.lossUSD - a.lossUSD;
    return b.totalPoints - a.totalPoints;
  });
  return ranked;
}

export function rankProjects(decisions: Iterable<Decision>, by: "points" | "excess" = "points"): DecisionDamage[] {
  const list = [...decisions].map(decisionDamage);
  list.sort((a, b) => {
    if (by === "excess") {
      const d = (b.excessUSD ?? -Infinity) - (a.excessUSD ?? -Infinity);
      if (d !== 0) return d;
    }
    return b.points - a.points || (b.excessUSD ?? 0) - (a.excessUSD ?? 0);
  });
  return list;
}

export function rankCountries(decisions: Iterable<Decision>): CountryDamage[] {
  const byCountry = new Map<string, CountryDamage>();
  for (const d of decisions) {
    const dmg = decisionDamage(d);
    const cur = byCountry.get(d.countryId) ?? { countryId: d.countryId, totalPoints: 0, excessUSD: 0, lossUSD: 0, decisionCount: 0 };
    cur.totalPoints += dmg.points;
    cur.excessUSD += dmg.excessUSD != null && dmg.excessUSD > 0 ? dmg.excessUSD : 0;
    cur.lossUSD += dmg.lossUSD;
    cur.decisionCount += 1;
    byCountry.set(d.countryId, cur);
  }
  return [...byCountry.values()].sort((a, b) => b.totalPoints - a.totalPoints || b.excessUSD - a.excessUSD);
}

/** Displayed score: negative = damaging (most negative is worst). */
export function displayScore(totalPoints: number): number {
  return -Math.round(totalPoints);
}
