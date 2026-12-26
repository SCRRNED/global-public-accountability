import { useMemo, useState } from "react";
import type { DecisionAnalysis } from "@/lib/calc";
import { METHOD_LABELS, whatIfScenario } from "@/lib/calc";
import { formatCompactUSD, formatLocal, formatNumber, formatPercent, formatUSD } from "@/lib/format";
import { useI18n } from "@/i18n";
import { QualityBadge } from "./QualityBadge";

export function PresentValuePanel({ analysis }: { analysis: DecisionAnalysis }) {
  const { t, lang } = useI18n();
  const d = analysis.decision;
  const pv = analysis.realizedPV;
  const [targetYear, setTargetYear] = useState(2026);
  const [assumedInflation, setAssumedInflation] = useState<number>(() => {
    if (pv?.inflationFactor && pv.originalYear < 2026) {
      const yrs = 2026 - pv.originalYear;
      return Math.round((Math.pow(pv.inflationFactor, 1 / yrs) - 1) * 1000) / 10;
    }
    return 3;
  });

  const whatIf = useMemo(() => {
    const baseUSD = pv?.originalUSD ?? (d.realizedCostUSD || d.initialBudgetUSD || null);
    if (baseUSD == null) return null;
    return whatIfScenario({ originalAmountUSD: baseUSD, originalYear: pv?.originalYear ?? d.year, assumedAnnualInflationPct: assumedInflation, targetYear });
  }, [pv, d, assumedInflation, targetYear]);

  const overrunPct = analysis.costOverrunPct;

  return (
    <div className="pv-panel">
      {/* Cost comparison — Method D */}
      {(d.initialBudgetUSD || d.realizedCostUSD) ? (
        <section className="card-block">
          <h3>{t("decision.costComparison")}</h3>
          <div className="kv-table">
            {d.initialBudgetUSD ? <Row label={t("decision.initial")} value={formatUSD(d.initialBudgetUSD)} sub={d.initialBudgetLocal ? formatLocal(d.initialBudgetLocal, pv?.originalCurrency && pv.originalCurrency !== "USD" ? pv.originalCurrency : "USD") : undefined} /> : null}
            {d.realizedCostUSD ? <Row label={t("decision.realized")} value={formatUSD(d.realizedCostUSD)} sub={d.realizedCostLocal && pv && pv.originalCurrency !== "USD" ? formatLocal(d.realizedCostLocal, pv.originalCurrency) : undefined} /> : null}
            {analysis.costOverrunUSD !== null && (
              <Row label={t("decision.overrun")} value={formatUSD(analysis.costOverrunUSD) + (overrunPct !== null ? ` (${overrunPct >= 0 ? "+" : ""}${formatPercent(overrunPct)})` : "")} strong />
            )}
          </div>
          {d.completionPct !== undefined && (
            <div className="progress-row">
              <span className="muted small">{t("decision.status")}: {t("common.status." + d.status)} · {d.completionPct}%</span>
              <div className="progress"><div style={{ width: d.completionPct + "%" }} /></div>
            </div>
          )}
        </section>
      ) : null}

      {/* Present value — Methods A & B */}
      {pv && pv.originalAmount > 0 && (
        <section className="card-block highlight">
          <h3>{t("decision.presentValue")} <span className="muted">({new Date().getFullYear()})</span></h3>
          <div className="pv-grid">
            <div className="pv-main">
              <div className="pv-label">A · {lang === "tr" ? "Enflasyonla güncelleme" : "Inflation-adjusted (Method A)"}</div>
              <div className="pv-value">{formatCompactUSD(pv.inflationAdjustedUSD)}</div>
              <div className="muted small">
                {formatLocal(pv.originalAmount, pv.originalCurrency)} ({pv.originalYear}) × {pv.inflationFactor ? pv.inflationFactor.toFixed(3) : "—"} enflasyon çarpanı
              </div>
              {pv.inflationPartial && <div className="warn-note">⚠ {lang === "tr" ? "Bazı yıllar enterpole edildi (seyrek seri)." : "Some years interpolated (sparse series) — flagged as estimated."} <QualityBadge quality="estimated" /></div>}
            </div>
            {!pv.isUSD && (
              <div className="pv-side">
                <div>
                  <div className="pv-label">B · {lang === "tr" ? "Bugünün kuru" : "At today's FX (Method B)"}</div>
                  <div className="pv-value-sm">{formatCompactUSD(pv.fxTodayUSD)}</div>
                  <div className="muted small">{formatLocal(pv.originalAmount, pv.originalCurrency)} ÷ {pv.fxCurrentPerUSD ? formatNumber(pv.fxCurrentPerUSD, 3) : "—"} {pv.originalCurrency}/USD ({pv.originalYear} kuru: {pv.fxOriginalPerUSD ? formatNumber(pv.fxOriginalPerUSD, 3) : "—"})</div>
                </div>
                <div>
                  <div className="pv-label">{lang === "tr" ? "O dönem USD karşılığı" : "USD equivalent back then"}</div>
                  <div className="pv-value-sm">{formatCompactUSD(pv.originalUSD)}</div>
                </div>
              </div>
            )}
          </div>
          {pv.notes.length > 0 && (
            <ul className="notes-list">{pv.notes.map((n, i) => <li key={i} className="muted small">ℹ {n}</li>)}</ul>
          )}
          <button className="formula-toggle" type="button" onClick={() => document.getElementById("pv-formula")?.classList.toggle("open")}>
            {lang === "tr" ? "Formülü göster" : "Show formula"}
          </button>
          <div id="pv-formula" className="formula-box">
            <code>
              {pv.isUSD
                ? `Bugün = ${formatUSD(pv.originalAmount)} × Π(1 + ABD TÜFE_y/100), ${pv.originalYear}→${2026}`
                : `Dönemin USD karşılığı = ${formatLocal(pv.originalAmount, pv.originalCurrency)} ÷ FX_${pv.originalYear} · Bugün(A) = Dönemin USD karşılığı × Π(1 + TÜFE_y/100) · Bugün(B) = ${formatLocal(pv.originalAmount, pv.originalCurrency)} ÷ FX_2026`}
            </code>
          </div>
        </section>
      )}

      {/* Method C / E / F */}
      {(analysis.hasDocumentedLoss || analysis.hasOpportunityCost || analysis.hasDebtInterest) && (
        <section className="card-block">
          <h3>{t("decision.methods")}</h3>
          {analysis.hasDocumentedLoss && (
            <div className="flag-row">
              <span className="method-chip lg">C</span>
              <div>
                <strong>{t("decision.documentedLoss")}: {formatUSD(d.documentedLossUSD)}</strong>
                {d.documentedLossNote && <p className="muted small">{d.documentedLossNote}</p>}
                <QualityBadge quality="verified" />
              </div>
            </div>
          )}
          {analysis.hasOpportunityCost && (
            <div className="flag-row">
              <span className="method-chip lg">E</span>
              <div>
                <strong>{t("decision.opportunity")}: {formatUSD(d.opportunityCostUSD)}</strong>
                <p className="muted small">{lang === "tr" ? "Teorik tahmin — gerçekleşmiş zarar değildir." : "Theoretical estimate — not a realised loss."}</p>
                <QualityBadge quality="estimated" />
              </div>
            </div>
          )}
          {analysis.hasDebtInterest && (
            <div className="flag-row">
              <span className="method-chip lg">F</span>
              <div>
                <strong>{t("decision.debtInterest")}: {formatUSD(d.debtInterestUSD)}</strong>
                <QualityBadge quality="verified" />
              </div>
            </div>
          )}
        </section>
      )}

      {/* Methods applied */}
      <section className="card-block">
        <h3>{t("decision.methods")}</h3>
        <div className="methods-grid">
          {Object.entries(METHOD_LABELS).map(([k, v]) => {
            const applied = analysis.methods.includes(k);
            return (
              <div key={k} className={"method-item" + (applied ? " applied" : " dim")}>
                <strong>{v.title}</strong>
                <span className="muted small">{v.desc}</span>
                {applied ? <span className="applied-tag">✓</span> : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* Method G — what-if */}
      {whatIf && (
        <section className="card-block whatif">
          <h3>{t("decision.alternative")} <span className="badge badge-estimated"><span className="dot" />{lang === "tr" ? "Varsayımsal" : "Hypothetical"}</span></h3>
          <p className="muted small">{t("decision.alternativeNote")}</p>
          <div className="whatif-controls">
            <label>
              {t("decision.assumeInflation")}: <strong>{assumedInflation.toFixed(1)}%</strong>
              <input type="range" min={0} max={60} step={0.5} value={assumedInflation} onChange={(e) => setAssumedInflation(Number(e.target.value))} />
            </label>
            <label>
              {t("decision.targetYear")}
              <select value={targetYear} onChange={(e) => setTargetYear(Number(e.target.value))}>
                {Array.from({ length: 2036 - (pv?.originalYear ?? d.year) }, (_, i) => (pv?.originalYear ?? d.year) + i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="whatif-result">
            <span className="muted">{lang === "tr" ? "Varsayımsal sonuç" : "Hypothetical result"}:</span>{" "}
            <strong>{formatCompactUSD(whatIf.resultUSD)}</strong>{" "}
            <span className="muted small">= {formatCompactUSD(pv?.originalUSD ?? d.realizedCostUSD ?? 0)} × (1+{assumedInflation.toFixed(1)}%)^{whatIf.years} (×{whatIf.factor.toFixed(2)})</span>
          </div>
        </section>
      )}

      {/* Assumptions */}
      {d.assumptions?.length > 0 && (
        <section className="card-block">
          <h3>{t("decision.assumptions")}</h3>
          <ul className="plain-list">{d.assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

function Row({ label, value, sub, strong }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return (
    <div className={"kv-row" + (strong ? " strong" : "")}>
      <span className="kv-label">{label}</span>
      <span className="kv-value">{value}{sub && <span className="muted small"> · {sub}</span>}</span>
    </div>
  );
}
