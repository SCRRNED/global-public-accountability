// ============================================================================
// Objective activity statistics per political actor — pure counts and sums
// from documented records only. These are descriptive facts, NOT judgments:
// a count of projects/complaints alone never implies success or failure.
// ============================================================================
import type { Decision, Person, Promise as PromiseRec, Term } from "@/data/types";

export type RoleCategory =
  | "head-state"
  | "head-government"
  | "deputy-head"
  | "minister"
  | "parliament"
  | "mayor"
  | "governor"
  | "party-leader"
  | "local-council"
  | "other";

function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/â/g, "a");
}

/** Classify a (Turkish-normalized or English) office title into a category. */
export function roleCategory(position: string): RoleCategory {
  const p = fold(position || "");
  if (p.includes("muhtar")) return "local-council";
  if (/meclis uyesi|belediye meclisi|il genel meclisi|council member|alderman/.test(p)) return "local-council";
  if (p.includes("belediye baskani") || p.includes("mayor")) return "mayor";
  if (/(^| )vali( |s|si|$)|governor/.test(p)) return "governor";
  if (p.includes("kaymakam")) return "governor";
  if (p.includes("baskan yardimcisi") || p.includes("basbakan yardimcisi") || p.includes("vice president") || p.includes("vice-president") || p.includes("deputy prime minister") || p.includes("vice chancellor") || p.includes("deputy premier")) return "deputy-head";
  if (p.includes("genel baskani") || p.includes("parti lideri") || p.includes("party leader") || p.includes("leader of the opposition") || p.includes("ana muhalefet")) return "party-leader";
  if (p.includes("milletvekili") || p.includes("senator") || p.includes("senator") || p.includes("congress") || p.includes("parliament") || p.includes("deputy") && p.includes("meclis")) return "parliament";
  if (p.includes("bakani") || p.includes("minister")) return "minister";
  if (p.includes("basbakan") || p.includes("sansolye") || p.includes("prime minister") || p.includes("premier") || p.includes("chancellor")) return "head-government";
  if (p.includes("cumhurbaskani") || p.includes("kral") || p.includes("kralice") || p.includes("imparator") || p.includes("sultan") || p.includes("emir") || p.includes("papa") || p.includes("hukumdar") || p.includes("president") || p.includes("monarch")) return "head-state";
  return "other";
}

export function personRoleCategories(personId: string, termsByPerson: Map<string, Term[]>): Set<RoleCategory> {
  const out = new Set<RoleCategory>();
  for (const t of termsByPerson.get(personId) ?? []) out.add(roleCategory(t.position));
  return out;
}

export interface ActorStats {
  projectsTotal: number;
  completed: number;
  ongoing: number;
  cancelled: number;
  delayedOrStalled: number;
  plannedAnnounced: number;
  announcedBudgetUSD: number;
  realizedUSD: number;
  excessUSD: number;
  lossUSD: number;
  overrunCount: number;
  avgCompletionPct: number | null;
  promisesTotal: number;
  promisesCompleted: number;
  promisesInProgress: number;
  promisesPartial: number;
  promisesCancelled: number;
  promisesUnverified: number;
}

export function actorStats(
  personId: string,
  decisions: Iterable<Decision>,
  promises: Iterable<PromiseRec> = []
): ActorStats {
  const mine = [...decisions].filter((d) => d.actorIds.includes(personId));
  const mineP = [...promises].filter((p) => p.personId === personId);
  const st: ActorStats = {
    projectsTotal: mine.length,
    completed: 0, ongoing: 0, cancelled: 0, delayedOrStalled: 0, plannedAnnounced: 0,
    announcedBudgetUSD: 0, realizedUSD: 0, excessUSD: 0, lossUSD: 0,
    overrunCount: 0, avgCompletionPct: null,
    promisesTotal: mineP.length,
    promisesCompleted: 0, promisesInProgress: 0, promisesPartial: 0,
    promisesCancelled: 0, promisesUnverified: 0,
  };
  let completionSum = 0, completionN = 0;
  for (const d of mine) {
    const status: string = d.status;
    if (status === "completed") st.completed++;
    else if (status === "cancelled") st.cancelled++;
    else if (status === "stalled" || status === "delayed" || status === "suspended") st.delayedOrStalled++;
    else if (status === "planned" || status === "announced" || status === "tender" || status === "unverified") st.plannedAnnounced++;
    else st.ongoing++;
    if (d.initialBudgetUSD) st.announcedBudgetUSD += d.initialBudgetUSD;
    if (d.realizedCostUSD) st.realizedUSD += d.realizedCostUSD;
    if (d.initialBudgetUSD && d.realizedCostUSD) {
      const excess = d.realizedCostUSD - d.initialBudgetUSD;
      if (excess > 0) { st.excessUSD += excess; st.overrunCount++; }
    }
    st.lossUSD += Math.max(0, d.documentedLossUSD ?? 0) + Math.max(0, d.opportunityCostUSD ?? 0) + Math.max(0, d.debtInterestUSD ?? 0);
    if (d.completionPct != null) { completionSum += d.completionPct; completionN++; }
  }
  st.avgCompletionPct = completionN ? Math.round(completionSum / completionN) : null;
  for (const pr of mineP) {
    if (pr.status === "completed") st.promisesCompleted++;
    else if (pr.status === "in-progress" || pr.status === "planned" || pr.status === "announced") st.promisesInProgress++;
    else if (pr.status === "partial") st.promisesPartial++;
    else if (pr.status === "cancelled") st.promisesCancelled++;
    else st.promisesUnverified++;
  }
  return st;
}

export interface OfficeNetwork {
  predecessors: Person[];
  successors: Person[];
}

/**
 * For a person's main offices (head-of-state/government, mayor, governor),
 * find who held the same office immediately before/after them in the same
 * country — the chain of responsibility for shared projects.
 */
export function officeNetwork(
  personId: string,
  termsByPerson: Map<string, Term[]>,
  personMap: Map<string, Person>,
  allTerms: Term[]
): OfficeNetwork {
  const myTerms = termsByPerson.get(personId) ?? [];
  const HEADISH: RoleCategory[] = ["head-state", "head-government", "mayor", "governor"];
  const predIds = new Set<string>();
  const succIds = new Set<string>();
  for (const t of myTerms) {
    const cat = roleCategory(t.position);
    if (!HEADISH.includes(cat)) continue;
    let bestPred: Term | null = null;
    let bestSucc: Term | null = null;
    for (const o of allTerms) {
      if (o.personId === personId || o.countryId !== t.countryId) continue;
      if (roleCategory(o.position) !== cat) continue;
      const oStart = o.startYear;
      const oEnd = o.endYear ?? 9999;
      if (oEnd <= (t.startYear ?? -Infinity) + 1) {
        if (!bestPred || oEnd > (bestPred.endYear ?? -1)) bestPred = o;
      }
      if (oStart >= (t.endYear ?? 9999) - 1 && t.endYear != null) {
        if (!bestSucc || oStart < bestSucc.startYear) bestSucc = o;
      }
    }
    if (bestPred) predIds.add(bestPred.personId);
    if (bestSucc) succIds.add(bestSucc.personId);
  }
  const resolve = (ids: Set<string>) =>
    [...ids].map((id) => personMap.get(id)).filter(Boolean) as Person[];
  return { predecessors: resolve(predIds).slice(0, 6), successors: resolve(succIds).slice(0, 6) };
}

export const ROLE_CATEGORY_LABELS: Record<RoleCategory, [string, string]> = {
  "head-state": ["Devlet Başkanı", "Head of state"],
  "head-government": ["Hükümet Başkanı", "Head of government"],
  "deputy-head": ["Başkan Yardımcısı", "Deputy head"],
  minister: ["Bakan", "Minister"],
  parliament: ["Milletvekili / Senatör", "MP / Senator"],
  mayor: ["Belediye Başkanı", "Mayor"],
  governor: ["Vali / Eyalet Valisi", "Governor"],
  "party-leader": ["Parti Lideri", "Party leader"],
  "local-council": ["Yerel Yönetim / Meclis Üyesi", "Local council"],
  other: ["Diğer Görevler", "Other offices"],
};
