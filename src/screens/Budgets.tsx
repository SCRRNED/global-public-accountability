import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import { budgetRows, budgetTotals, countryBudget } from "@/lib/budget";
import { verificationLabel } from "@/lib/verification";
import { formatCompactUSD, formatLocal, formatPercent } from "@/lib/format";
import type { VerificationStatus } from "@/data/types";

const VERIF_CLASS: Record<VerificationStatus, string> = {
  "official-verified": "badge-official",
  "multi-source": "badge-verified",
  "citizen-reported": "badge-estimated",
  pending: "badge-estimated",
  insufficient: "badge-missing",
  conflicting: "badge-missing",
  stale: "badge-estimated",
};

export function BudgetsScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [params] = useSearchParams();
  const [countryId, setCountryId] = useState(params.get("country") ?? "TR");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [status, setStatus] = useState("all");
  const [onlyOverrun, setOnlyOverrun] = useState(false);
  const [onlyMissingRealized, setOnlyMissingRealized] = useState(false);

  const rows = useMemo(() => {
    if (!repo) return [];
    return budgetRows([...repo.decisionMap.values()], repo.countryMap, repo.sourceMap, repo.currentYear).filter(
      (r) => r.countryId === countryId,
    );
  }, [repo, countryId]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (status !== "all" && r.status !== status) return false;
        if (onlyOverrun && !(r.overrunPct != null && r.overrunPct > 0)) return false;
        if (onlyMissingRealized && r.realizedUSD != null) return false;
        if (needle) {
          const hay = (r.title + " " + r.institution + " " + (r.contractor ?? "") + " " + (r.city ?? "")).toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      })
      .sort((a, b) => b.year - a.year);
  }, [rows, q, status, onlyOverrun, onlyMissingRealized]);

  const totals = useMemo(() => budgetTotals(filtered), [filtered]);

  const annual = useMemo(() => {
    if (!repo) return null;
    return countryBudget(
      countryId,
      repo.yearsByCountry.get(countryId) ?? [],
      repo.countryMap.get(countryId),
      repo.macroMap.get(countryId),
    );
  }, [repo, countryId]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  const country = repo.countryMap.get(countryId);
  const cur = country?.currency.code ?? "USD";
  const years = (repo.yearsByCountry.get(countryId) ?? []).map((y) => y.year);
  const latest = annual?.years.filter((y) => y.totalLocal > 0).slice(-1)[0];

  return (
    <div>
      <PageHeader
        title={tr ? "Kamu bütçesi ve harcamalar" : "Public budget & spending"}
        sub={tr
          ? "Açıklanan bütçe ile gerçekleşen harcama ayrı gösterilir. Tutarlar özgün para biriminde saklanır; USD değeri yalnızca belgeli kurla çevrilir. Eksik veri tahminle doldurulmaz."
          : "Announced budget and realized spending are shown separately. Amounts keep their original currency; USD appears only via a documented rate. Missing data is never filled by guessing."}
      />

      <div className="filter-row rank-controls">
        <label className="muted small">
          {t("rank.byCountry")}{" "}
          <select value={countryId} onChange={(e) => setCountryId(e.target.value)}>
            {repo.countries.map((c) => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
          </select>
        </label>
        <input
          type="search"
          className="rank-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr ? "Proje, kurum, yüklenici ara…" : "Search project, institution, contractor…"}
          aria-label={tr ? "Ara" : "Search"}
        />
        <label className="muted small">
          {t("rank.status")}{" "}
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">{tr ? "Tümü" : "All"}</option>
            {(["completed", "ongoing", "delayed", "stalled", "cancelled", "planned", "announced", "tender", "started", "suspended", "unverified"] as const).map((s) => (
              <option key={s} value={s}>{t("common.status." + s)}</option>
            ))}
          </select>
        </label>
        <label className="muted small"><input type="checkbox" checked={onlyOverrun} onChange={(e) => setOnlyOverrun(e.target.checked)} /> {tr ? "Yalnızca bütçe aşımı" : "Overruns only"}</label>
        <label className="muted small"><input type="checkbox" checked={onlyMissingRealized} onChange={(e) => setOnlyMissingRealized(e.target.checked)} /> {tr ? "Gerçekleşen harcama yok" : "No realized figure"}</label>
      </div>

      <div className="hero-stats rank-stats">
        <div><strong>{totals.count}</strong><span>{tr ? "proje kaydı" : "project records"}</span></div>
        <div><strong>{formatCompactUSD(totals.announcedUSD)}</strong><span>{tr ? `açıklanan (${totals.withInitialUSD} kayıt)` : `announced (${totals.withInitialUSD} records)`}</span></div>
        <div><strong>{formatCompactUSD(totals.realizedUSD)}</strong><span>{tr ? `gerçekleşen (${totals.withRealizedUSD} kayıt)` : `realized (${totals.withRealizedUSD} records)`}</span></div>
        <div><strong>{formatCompactUSD(totals.excessUSD)}</strong><span>{tr ? `belgeli aşım (${totals.overrunCount} proje)` : `documented overrun (${totals.overrunCount} projects)`}</span></div>
      </div>

      <section className="card-block">
        <h2>{tr ? "Proje bazında bütçe" : "Budget by project"}</h2>
        <p className="muted small">
          {tr
            ? `Para birimi: ${cur}. ${totals.withBoth} projede hem ilk bütçe hem gerçekleşen harcama belgeli; aşım yalnızca bu projelerde hesaplanır.`
            : `Currency: ${cur}. ${totals.withBoth} projects have both the initial budget and realized spending documented; overruns are computed only for those.`}
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{tr ? "Proje" : "Project"}</th>
                <th>{tr ? "Yıl" : "Year"}</th>
                <th>{tr ? "Kurum" : "Institution"}</th>
                <th>{tr ? "İlk bütçe" : "Initial budget"}</th>
                <th>{tr ? "Gerçekleşen" : "Realized"}</th>
                <th>{tr ? "Aşım" : "Overrun"}</th>
                <th>{tr ? "Finansman" : "Financing"}</th>
                <th>{tr ? "Yüklenici" : "Contractor"}</th>
                <th>{tr ? "Doğrulama" : "Verification"}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.decisionId}>
                  <td>
                    <Link to={`/decision/${r.decisionId}`}><strong>{r.title}</strong></Link>
                    {r.city && <span className="muted small"> · {r.city}</span>}
                  </td>
                  <td>{r.year}</td>
                  <td>{r.institution}</td>
                  <td>
                    {r.initialLocal != null ? formatLocal(r.initialLocal, r.currency) : r.initialUSD ? formatCompactUSD(r.initialUSD) : <span className="muted">—</span>}
                    {r.initialUSD && r.initialLocal != null && <span className="muted small"><br />{formatCompactUSD(r.initialUSD)}</span>}
                  </td>
                  <td>
                    {r.realizedLocal != null ? formatLocal(r.realizedLocal, r.currency) : r.realizedUSD ? formatCompactUSD(r.realizedUSD) : <span className="token-missing">{tr ? "açıklanmadı" : "not disclosed"}</span>}
                  </td>
                  <td>{r.overrunPct != null ? <span className={r.overrunPct > 0 ? "overrun-pos" : ""}>{formatPercent(r.overrunPct)}{r.excessUSD != null ? ` · ${formatCompactUSD(r.excessUSD)}` : ""}</span> : <span className="muted">—</span>}</td>
                  <td>{r.financingSource ?? <span className="token-missing">{tr ? "açıklanmadı" : "not disclosed"}</span>}</td>
                  <td>{r.contractor ?? <span className="token-missing">{tr ? "açıklanmadı" : "not disclosed"}</span>}</td>
                  <td>
                    <span className={`badge ${VERIF_CLASS[r.verification]}`} title={r.verification}>
                      <span className="dot" /> {verificationLabel(r.verification, lang)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <p className="muted">{tr ? "Bu filtreye uygun kayıt yok." : "No record matches this filter."}</p>}
      </section>

      <section className="card-block">
        <h2>{tr ? "Yıllık kamu harcaması (belgeli döküm)" : "Annual public spending (documented breakdown)"}</h2>
        {latest ? (
          <>
            <p className="muted small">
              {tr
                ? `Son belgeli yıl: ${latest.year}. Toplam ${formatLocal(latest.totalLocal, latest.currency)}${latest.totalUSD ? ` ≈ ${formatCompactUSD(latest.totalUSD)}` : ""}.`
                : `Latest documented year: ${latest.year}. Total ${formatLocal(latest.totalLocal, latest.currency)}${latest.totalUSD ? ` ≈ ${formatCompactUSD(latest.totalUSD)}` : ""}.`}
              {latest.partial && (tr ? " Bazı kalemler tahminidir." : " Some items are estimated.")}
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>{tr ? "Yıl" : "Year"}</th><th>{tr ? "Belgeli toplam" : "Documented total"}</th><th>USD</th><th>{tr ? "Kalem" : "Items"}</th><th>{tr ? "Kaynak" : "Sources"}</th></tr></thead>
                <tbody>
                  {annual!.years.filter((y) => y.totalLocal > 0).slice(-12).reverse().map((y) => (
                    <tr key={y.year}>
                      <td><Link to={`/country/${countryId}/${y.year}`}>{y.year}</Link></td>
                      <td>{formatLocal(y.totalLocal, y.currency)}{y.partial && <span className="badge badge-estimated sm"><span className="dot" />{t("quality.estimated")}</span>}</td>
                      <td>{y.totalUSD ? formatCompactUSD(y.totalUSD) : <span className="muted">—</span>}</td>
                      <td>{y.items.length}</td>
                      <td>
                        {y.sourceIds.map((sid) => {
                          const s = repo.sourceMap.get(sid);
                          return s ? <span key={sid} className="src-chip-sm"><a href={s.url} target="_blank" rel="noopener noreferrer">{s.publisher} ↗</a></span> : null;
                        })}
                        {y.sourceIds.length === 0 && <span className="token-missing">{tr ? "kaynak yok" : "no source"}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted small">
              {tr
                ? "Onaylanan bütçe tutarı bu veri setinde kurum bazında ayrı bir tablo olarak bulunmuyor; bu nedenle 'onaylanan / gerçekleşen' karşılaştırması yalnızca belgeli yıllar için yapılabilir. Boş alanlar tahminle doldurulmaz."
                : "Approved institution budgets are not a separate table in this dataset, so an approved-vs-realized comparison is possible only for years with documented figures. Empty fields are never filled by guessing."}
            </p>
            <p className="muted small">
              {tr ? "Belgeli yıl aralığı: " : "Documented year range: "}
              {years.length ? `${Math.min(...years)}–${Math.max(...years)}` : "—"}
            </p>
          </>
        ) : (
          <p className="muted">{tr ? "Bu ülke için harcama dökümü kaydı yok." : "No spending breakdown records for this country."}</p>
        )}
      </section>

      <p className="note-box">
        ℹ {tr
          ? "Enflasyon düzeltmeli değerler ve döviz karşılıkları proje sayfasındaki 'Bugünün karşılığı' panelinde hesaplanır; özgün tutar her zaman korunur. Bütçe revizyonları, ihale tutarları ve yüklenici sözleşme bedelleri yalnızca kaynak belge varsa gösterilir."
          : "Inflation-adjusted and FX figures are calculated in the project page's 'Today's equivalent' panel; the original amount is always kept. Budget revisions, tender amounts and contract values appear only when a source document exists."}
      </p>
    </div>
  );
}
