// ============================================================================
// Institution profiles — derived at runtime from project and promise records.
// No institution table is invented: a profile exists only when at least one
// documented record names the institution.
// ============================================================================
import type { Decision, Institution, Person, Promise as PromiseRec } from "@/data/types";

export function institutionKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/â/g, "a")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function buildInstitutions(
  decisions: Decision[],
  promises: PromiseRec[],
  personMap: Map<string, Person>,
  currentYear: number,
): Institution[] {
  const map = new Map<string, Institution>();

  const ensure = (name: string, countryId: string): Institution => {
    const key = institutionKey(name);
    let rec = map.get(key);
    if (!rec) {
      rec = {
        key,
        name,
        countryIds: [],
        actorIds: [],
        projectIds: [],
        promiseIds: [],
        announcedUSD: 0,
        realizedUSD: 0,
        excessUSD: 0,
        completed: 0,
        ongoing: 0,
        cancelled: 0,
        delayed: 0,
        other: 0,
        sourceIds: [],
        years: [],
        categories: [],
      };
      map.set(key, rec);
    }
    if (countryId && !rec.countryIds.includes(countryId)) rec.countryIds.push(countryId);
    return rec;
  };

  for (const d of decisions) {
    if (!d.institution) continue;
    const rec = ensure(d.institution, d.countryId);
    if (!rec.projectIds.includes(d.id)) rec.projectIds.push(d.id);
    for (const a of d.actorIds) if (!rec.actorIds.includes(a)) rec.actorIds.push(a);
    for (const s of d.sourceIds) if (!rec.sourceIds.includes(s)) rec.sourceIds.push(s);
    if (!rec.years.includes(d.year)) rec.years.push(d.year);
    if (d.category && !rec.categories.includes(d.category)) rec.categories.push(d.category);
    if (d.initialBudgetUSD) rec.announcedUSD += d.initialBudgetUSD;
    if (d.realizedCostUSD) rec.realizedUSD += d.realizedCostUSD;
    if (d.initialBudgetUSD && d.realizedCostUSD && d.realizedCostUSD > d.initialBudgetUSD) {
      rec.excessUSD += d.realizedCostUSD - d.initialBudgetUSD;
    }
    const end = d.actualEndYear ?? currentYear;
    const open = d.status === "ongoing" || d.status === "delayed" || d.status === "started" || d.status === "tender";
    if (d.status === "completed") rec.completed++;
    else if (d.status === "cancelled") rec.cancelled++;
    else if (d.status === "delayed" || d.status === "stalled" || d.status === "suspended" || (open && end < currentYear - 2)) rec.delayed++;
    else if (open) rec.ongoing++;
    else rec.other++;
  }

  for (const p of promises) {
    if (!p.institution) continue;
    const person = personMap.get(p.personId);
    const rec = ensure(p.institution, p.countryId ?? person?.countryId ?? "");
    if (!rec.promiseIds.includes(p.id)) rec.promiseIds.push(p.id);
    if (!rec.actorIds.includes(p.personId)) rec.actorIds.push(p.personId);
    for (const s of p.sourceIds) if (!rec.sourceIds.includes(s)) rec.sourceIds.push(s);
    if (!rec.years.includes(p.announcedYear)) rec.years.push(p.announcedYear);
  }

  return [...map.values()]
    .filter((i) => i.projectIds.length + i.promiseIds.length > 0)
    .map((i) => ({ ...i, years: [...i.years].sort((a, b) => a - b) }))
    .sort((a, b) => b.projectIds.length - a.projectIds.length || a.name.localeCompare(b.name));
}

export function getInstitution(list: Institution[], key: string): Institution | undefined {
  return list.find((i) => i.key === key);
}
