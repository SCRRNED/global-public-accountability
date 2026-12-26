import type { Decision, MacroSeries, PresentValueInput } from "@/data/types";

export const CURRENT_YEAR = 2026;

export interface PVResult {
  originalAmount: number;
  originalCurrency: string;
  originalYear: number;
  isUSD: boolean;
  /** Amount expressed in USD at the time it was recorded. */
  originalUSD: number | null;
  fxOriginalPerUSD: number | null;
  fxCurrentPerUSD: number | null;
  /** True when the FX rate for a needed year was interpolated between anchors. */
  fxInterpolated: boolean;
  /** Cumulative inflation factor from originalYear to CURRENT_YEAR. */
  inflationFactor: number | null;
  /** True when some inflation years were interpolated (sparse anchors). */
  inflationPartial: boolean;
  /** Method A — inflation-adjusted (today's purchasing-power equivalent). */
  inflationAdjustedUSD: number | null;
  /** Method B — same local amount converted at today's exchange rate. */
  fxTodayUSD: number | null;
  notes: string[];
}

/**
 * Linear interpolation over a sparse year->value series.
 * Returns null only when the series is empty. Years outside the known range
 * clamp to the nearest anchor and are flagged via `interpolated`.
 */
export function seriesValueAt(
  series: Record<number, number>,
  year: number,
): { value: number; interpolated: boolean } | null {
  if (series[year] !== undefined) return { value: series[year], interpolated: false };
  const years = Object.keys(series).map(Number).sort((a, b) => a - b);
  if (years.length === 0) return null;
  if (year < years[0]) return { value: series[years[0]], interpolated: true };
  if (year > years[years.length - 1]) return { value: series[years[years.length - 1]], interpolated: true };
  for (let i = 0; i < years.length - 1; i++) {
    const a = years[i];
    const b = years[i + 1];
    if (year > a && year < b) {
      const t = (year - a) / (b - a);
      return { value: series[a] + (series[b] - series[a]) * t, interpolated: true };
    }
  }
  return null;
}

/** Inflation rate (%) for a year, interpolated between sparse anchors. */
export function inflationAt(macro: MacroSeries, year: number) {
  return seriesValueAt(macro.inflation, year);
}

/** Local-per-USD rate for a year, interpolated between sparse anchors. */
export function fxAt(macro: MacroSeries, year: number) {
  return seriesValueAt(macro.fxPerUSD, year);
}

function cumulativeInflation(macro: MacroSeries, fromYear: number, toYear: number) {
  let factor = 1;
  let any = false;
  let partial = false;
  for (let y = fromYear; y < toYear; y++) {
    const v = seriesValueAt(macro.inflation, y);
    if (!v) {
      partial = true;
      continue;
    }
    if (v.interpolated) partial = true;
    factor *= 1 + v.value / 100;
    any = true;
  }
  return { factor: any ? factor : null, partial };
}

/**
 * Present-value engine. Transparent, formula-driven, and defensive: when a
 * required input (FX rate or inflation) is missing it returns nulls rather
 * than fabricating a number.
 *
 * IMPORTANT: for amounts already in USD, pass the UNITED STATES macro series
 * (US CPI), not the decision country's series. analyzeDecision does this.
 */
export function computePresentValue(
  input: PresentValueInput,
  macro: MacroSeries | undefined,
  currentYear: number = CURRENT_YEAR,
): PVResult {
  const { originalAmount, originalCurrency, originalYear, isUSD } = input;
  const notes: string[] = [];

  if (isUSD || originalCurrency === "USD") {
    let factor: number | null = null;
    let partial = false;
    if (macro) {
      const r = cumulativeInflation(macro, originalYear, currentYear);
      factor = r.factor;
      partial = r.partial;
      if (partial) notes.push("ABD TÜFE serisi bazı yıllarda seyrektir; değerler sabit noktalar arasında doğrusal enterpole edilir.");
    } else {
      notes.push("USD bazı için ABD enflasyon serisi yok.");
    }
    return {
      originalAmount,
      originalCurrency: "USD",
      originalYear,
      isUSD: true,
      originalUSD: originalAmount,
      fxOriginalPerUSD: 1,
      fxCurrentPerUSD: 1,
      fxInterpolated: false,
      inflationFactor: factor,
      inflationPartial: partial,
      inflationAdjustedUSD: factor === null ? null : originalAmount * factor,
      fxTodayUSD: originalAmount,
      notes,
    };
  }

  if (!macro) {
    notes.push("Bu para birimi için makro seri yok.");
    return baseNull(originalAmount, originalCurrency, originalYear, notes);
  }

  const fxO = fxAt(macro, originalYear);
  const fxC = fxAt(macro, currentYear);
  if (!fxO) notes.push(`${originalYear} yılı (${originalCurrency}/USD) kuru mevcut değil.`);
  if (!fxC) notes.push(`${currentYear} yılı (${originalCurrency}/USD) kuru mevcut değil.`);
  if (fxO?.interpolated) notes.push(`${originalYear} yılı kuru, en yakın bilinen yıllar arasında enterpole edildi.`);
  if (fxC?.interpolated) notes.push(`${currentYear} yılı kuru, en yakın bilinen yıllar arasında enterpole edildi.`);

  const originalUSD = fxO ? originalAmount / fxO.value : null;
  const fxTodayUSD = fxC ? originalAmount / fxC.value : null;

  const infl = cumulativeInflation(macro, originalYear, currentYear);
  if (infl.factor === null) notes.push("Bu para biriminin enflasyon serisi eksik.");
  else if (infl.partial) notes.push("Enflasyon serisi seyrektir; eksik yıllar sabit noktalar arasında doğrusal enterpole edilir ve işaretlenir.");

  const inflationAdjustedUSD = originalUSD !== null && infl.factor !== null ? originalUSD * infl.factor : null;

  return {
    originalAmount,
    originalCurrency,
    originalYear,
    isUSD: false,
    originalUSD,
    fxOriginalPerUSD: fxO ? fxO.value : null,
    fxCurrentPerUSD: fxC ? fxC.value : null,
    fxInterpolated: Boolean(fxO?.interpolated || fxC?.interpolated),
    inflationFactor: infl.factor,
    inflationPartial: infl.partial,
    inflationAdjustedUSD,
    fxTodayUSD,
    notes,
  };
}

function baseNull(amount: number, currency: string, year: number, notes: string[]): PVResult {
  return {
    originalAmount: amount,
    originalCurrency: currency,
    originalYear: year,
    isUSD: false,
    originalUSD: null,
    fxOriginalPerUSD: null,
    fxCurrentPerUSD: null,
    fxInterpolated: false,
    inflationFactor: null,
    inflationPartial: false,
    inflationAdjustedUSD: null,
    fxTodayUSD: null,
    notes,
  };
}

export interface DecisionAnalysis {
  decision: Decision;
  realizedPV: PVResult | null;
  initialPV: PVResult | null;
  costOverrunUSD: number | null;
  costOverrunPct: number | null;
  methods: string[];
  hasDocumentedLoss: boolean;
  hasOpportunityCost: boolean;
  hasDebtInterest: boolean;
}

/**
 * Full analysis of a decision: present values, overrun, applied methods.
 * `usMacro` (United States CPI/FX series) is used whenever an amount is
 * denominated in USD, regardless of the decision's country.
 */
export function analyzeDecision(
  decision: Decision,
  macro: MacroSeries | undefined,
  currentYear: number = CURRENT_YEAR,
  usMacro?: MacroSeries,
): DecisionAnalysis {
  let realizedPV: PVResult | null = null;
  if (decision.presentValue) {
    const pv = decision.presentValue;
    const isUsd = pv.isUSD || pv.originalCurrency === "USD";
    realizedPV = computePresentValue(pv, isUsd ? (usMacro ?? macro) : macro, currentYear);
  }

  let initialPV: PVResult | null = null;
  if (decision.initialBudgetUSD) {
    initialPV = computePresentValue(
      { originalAmount: decision.initialBudgetUSD, originalCurrency: "USD", originalYear: decision.year, isUSD: true },
      usMacro ?? macro,
      currentYear,
    );
  }

  const costOverrunUSD =
    decision.realizedCostUSD != null && decision.initialBudgetUSD
      ? decision.realizedCostUSD - decision.initialBudgetUSD
      : null;
  const costOverrunPct =
    costOverrunUSD !== null && decision.initialBudgetUSD
      ? (costOverrunUSD / decision.initialBudgetUSD) * 100
      : null;

  const methods = (decision.method || "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);

  return {
    decision,
    realizedPV,
    initialPV,
    costOverrunUSD,
    costOverrunPct,
    methods,
    hasDocumentedLoss: decision.documentedLossUSD != null && decision.documentedLossUSD > 0,
    hasOpportunityCost: decision.opportunityCostUSD != null && decision.opportunityCostUSD > 0,
    hasDebtInterest: decision.debtInterestUSD != null && decision.debtInterestUSD > 0,
  };
}

/** Method G helper — hypothetical scenario with user-chosen assumptions. */
export function whatIfScenario(args: {
  originalAmountUSD: number;
  originalYear: number;
  assumedAnnualInflationPct: number;
  targetYear: number;
}): { years: number; factor: number; resultUSD: number } {
  const years = Math.max(0, args.targetYear - args.originalYear);
  const factor = Math.pow(1 + args.assumedAnnualInflationPct / 100, years);
  return { years, factor, resultUSD: args.originalAmountUSD * factor };
}

/** Method labels (A–G) used across the UI. */
export const METHOD_LABELS: Record<string, { title: string; desc: string }> = {
  A: { title: "A · Enflasyon güncellemesi", desc: "Geçmişteki bir tutarın günümüzdeki satın alma gücü karşılığı." },
  B: { title: "B · Döviz karşılığı", desc: "Geçmiş tutarın geçmiş ve güncel kurlarla karşılaştırılması." },
  C: { title: "C · Belgelenmiş zarar", desc: "Denetim raporları, kamu kayıtları veya güvenilir kaynaklarla tespit edilmiş zarar." },
  D: { title: "D · Maliyet aşımı", desc: "Bir projenin ilk bütçesi ile gerçekleşen toplam maliyeti." },
  E: { title: "E · Fırsat maliyeti", desc: "Aynı fonların alternatif kullanımının teorik değeri (tahmini)." },
  F: { title: "F · Borç ve faiz", desc: "Dönemsel borç gelişimi, faiz gideri ve güncel karşılık." },
  G: { title: "G · Alternatif senaryo", desc: "‘Ya olursa’ incelemek için kullanıcı ayarlı varsayımlar (varsayımsal)." },
};
