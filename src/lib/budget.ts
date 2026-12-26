// ============================================================================
// Public budget & spending module.
// ----------------------------------------------------------------------------
// Two separate things are always shown apart:
//   - the ANNOUNCED budget (initial / last revised, as recorded)
//   - the REALIZED spending (only when documented)
// Money keeps its original currency. A USD figure is shown only when the
// record contains a documented USD amount or when an FX rate for that year is
// available (then it is labelled as converted).
// ============================================================================
import type { Country, Decision, MacroSeries, Source } from "@/data/types";
import { fxAt } from "@/lib/calc";
import { projectGaps, recordVerification, type GapSummary } from "@/lib/verification";
import type { VerificationStatus } from "@/data/types";

export interface BudgetRow {
  decisionId: string;
  title: string;
  countryId: string;
  year: number;
  status: string;
  category?: string;
  city?: string;
  institution: string;
  currency: string;
  initialLocal?: number;
  realizedLocal?: number;
  initialUSD?: number;
  realizedUSD?: number;
  excessUSD?: number;
  overrunPct?: number;
  financingSource?: string;
  contractor?: string;
  hasTenderDocs: boolean;
  revisions: number;
  verification: VerificationStatus;
  sourceIds: string[];
  gaps: GapSummary;
}

export function budgetRows(
  decisions: Decision[],
  countryMap: Map<string, Country>,
  sourceMap: Map<string, Source>,
  currentYear: number,
): BudgetRow[] {
  return decisions.map((d) => {
    const country = countryMap.get(d.countryId);
    const ongoing = d.status === "ongoing" || d.status === "started" || d.status === "tender" || d.status === "delayed";
    const ver = recordVerification(d, sourceMap, currentYear, { ongoing });
    const excessUSD =
      d.initialBudgetUSD && d.realizedCostUSD ? d.realizedCostUSD - d.initialBudgetUSD : undefined;
    return {
      decisionId: d.id,
      title: d.title,
      countryId: d.countryId,
      year: d.year,
      status: d.status,
      category: d.category,
      city: d.city,
      institution: d.institution,
      currency: country?.currency.code ?? "USD",
      initialLocal: d.initialBudgetLocal,
      realizedLocal: d.realizedCostLocal,
      initialUSD: d.initialBudgetUSD,
      realizedUSD: d.realizedCostUSD,
      excessUSD,
      overrunPct: excessUSD != null && d.initialBudgetUSD ? (excessUSD / d.initialBudgetUSD) * 100 : undefined,
      financingSource: d.financingSource,
      contractor: d.contractor,
      hasTenderDocs: (d.tenderDocuments ?? []).length > 0,
      revisions: (d.budgetRevisions ?? []).length,
      verification: ver.status,
      sourceIds: d.sourceIds,
      gaps: projectGaps(d, sourceMap),
    };
  });
}

export interface BudgetTotals {
  announcedUSD: number;
  realizedUSD: number;
  excessUSD: number;
  announcedLocalByCurrency: Record<string, number>;
  realizedLocalByCurrency: Record<string, number>;
  count: number;
  withInitialUSD: number;
  withRealizedUSD: number;
  withBoth: number;
  overrunCount: number;
}

export function budgetTotals(rows: BudgetRow[]): BudgetTotals {
  const t: BudgetTotals = {
    announcedUSD: 0,
    realizedUSD: 0,
    excessUSD: 0,
    announcedLocalByCurrency: {},
    realizedLocalByCurrency: {},
    count: rows.length,
    withInitialUSD: 0,
    withRealizedUSD: 0,
    withBoth: 0,
    overrunCount: 0,
  };
  for (const r of rows) {
    if (r.initialUSD) {
      t.announcedUSD += r.initialUSD;
      t.withInitialUSD++;
    }
    if (r.realizedUSD) {
      t.realizedUSD += r.realizedUSD;
      t.withRealizedUSD++;
    }
    if (r.initialUSD && r.realizedUSD) {
      t.withBoth++;
      if (r.excessUSD && r.excessUSD > 0) {
        t.excessUSD += r.excessUSD;
        t.overrunCount++;
      }
    }
    if (r.initialLocal != null) {
      t.announcedLocalByCurrency[r.currency] = (t.announcedLocalByCurrency[r.currency] ?? 0) + r.initialLocal;
    }
    if (r.realizedLocal != null) {
      t.realizedLocalByCurrency[r.currency] = (t.realizedLocalByCurrency[r.currency] ?? 0) + r.realizedLocal;
    }
  }
  return t;
}

export interface YearSpendingRow {
  year: number;
  currency: string;
  totalLocal: number;
  totalUSD: number | null;
  /** True when at least one category amount is marked estimated/missing. */
  partial: boolean;
  items: { label: string; category: string; amountLocal?: number; amountUSD?: number; quality: string }[];
  sourceIds: string[];
}

export interface CountryBudgetOverview {
  currency: string;
  years: YearSpendingRow[];
  documentedHighlights: { label: string; value: string }[];
}

/**
 * Annual public-spending rows from the country's year records. Local-currency
 * totals are converted to USD only through the documented annual FX rate; if
 * that rate is missing the USD column stays empty.
 */
export function countryBudget(
  countryId: string,
  years: { year: number; spending: { category: string; label: string; amountLocal?: number; amountUSD?: number; quality: string; sourceId?: string }[] }[],
  country: Country | undefined,
  macro: MacroSeries | undefined,
): CountryBudgetOverview {
  const rows: YearSpendingRow[] = years.map((y) => {
    let totalLocal = 0;
    let totalUSD = 0;
    let usdKnown = true;
    let partial = false;
    const sourceIds = new Set<string>();
    const items = (y.spending ?? []).map((s) => {
      if (s.quality === "estimated" || s.quality === "missing") partial = true;
      if (s.sourceId) sourceIds.add(s.sourceId);
      if (s.amountLocal != null) {
        totalLocal += s.amountLocal;
        const fx = macro ? fxAt(macro, y.year) : null;
        if (fx) totalUSD += s.amountLocal / fx.value;
        else usdKnown = false;
      }
      if (s.amountUSD != null) totalUSD += s.amountUSD;
      return {
        label: s.label,
        category: s.category,
        amountLocal: s.amountLocal,
        amountUSD: s.amountUSD,
        quality: s.quality,
      };
    });
    return {
      year: y.year,
      currency: country?.currency.code ?? "USD",
      totalLocal,
      totalUSD: usdKnown && (totalLocal > 0 || totalUSD > 0) ? totalUSD : null,
      partial,
      items,
      sourceIds: [...sourceIds],
    };
  });
  rows.sort((a, b) => a.year - b.year);
  return { currency: country?.currency.code ?? "USD", years: rows, documentedHighlights: [] };
}
