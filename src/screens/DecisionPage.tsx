import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { analyzeDecision } from "@/lib/calc";
import { formatCompactUSD, formatLocal } from "@/lib/format";
import { gapShort, projectGaps, recordVerification, verificationLabel } from "@/lib/verification";
import { loadComplaints, type Complaint } from "@/lib/complaints";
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
import { DecisionCard, PersonLine } from "@/components/Cards";
import { PresentValuePanel } from "@/components/PresentValuePanel";
import { SourceList } from "@/components/SourceList";
import { PageHeader } from "@/components/Layout";
import { ShareButtons } from "@/components/ShareButtons";
import { OFFICIAL_CONTACTS } from "@/lib/links";

export function DecisionScreen() {
  const { id } = useParams<{ id: string }>();
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  useEffect(() => setComplaints(loadComplaints()), []);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error) return <div className="state-box error">⚠ {error}</div>;
  const decision = id ? repo?.decisionMap.get(id) : undefined;
  if (!repo || !decision) {
    return (
      <div>
        <PageHeader back="/decisions" title={t("decision.notFound")} />
        <p className="muted"><Link to="/decisions">{t("nav.decisions")} →</Link></p>
      </div>
    );
  }

  const country = repo.countryMap.get(decision.countryId);
  const macro = repo.macroMap.get(decision.countryId);
  const usMacro = repo.macroMap.get("US");
  const analysis = analyzeDecision(decision, macro, repo.currentYear, usMacro);
  const related = (decision.relatedDecisionIds ?? []).map((rid) => repo.decisionMap.get(rid)).filter(Boolean);
  // Fallback related: same country, exclude self
  const relatedList = related.length ? related : [...repo.decisionMap.values()].filter((d) => d.countryId === decision.countryId && d.id !== decision.id).slice(0, 3);
  const contacts = OFFICIAL_CONTACTS[decision.countryId] ?? [];
  const verification = recordVerification(decision, repo.sourceMap, repo.currentYear, {
    ongoing: decision.status === "ongoing" || decision.status === "started" || decision.status === "tender",
  });
  const gaps = projectGaps(decision, repo.sourceMap);
  const projectComplaints = complaints.filter((c) => c.projectId === decision.id);
  const actorsById = new Map(decision.actorIds.map((aid) => [aid, repo.personMap.get(aid)]));
  const roleLabel = (r: string) =>
    ({ proposed: tr ? "öneren" : "proposed", implemented: tr ? "yürüten" : "implemented", completed: tr ? "tamamlayan" : "completed", supervised: tr ? "denetleyen" : "supervised", involved: tr ? "ilgili" : "involved" } as Record<string, string>)[r] ?? r;
  const actorLinks = decision.actorRoles?.length
    ? decision.actorRoles
    : decision.actorIds.map((personId) => ({ personId, role: "involved" as const }));

  return (
    <div>
      <PageHeader back={country ? `/country/${country.id}` : "/decisions"} title={decision.title} />
      <div className="decision-head-meta">
        {country && <Link to={`/country/${country.id}`} className="tag">{country.flag} {country.name}</Link>}
        <span className="tag ghost">{decision.year}{decision.date ? ` · ${decision.date}` : ""}</span>
        <span className={`badge badge-status-${decision.status}`}>{t("common.status." + decision.status)}</span>
        {decision.category && <span className="tag ghost">{t("category." + decision.category)}</span>}
        {decision.city && <span className="tag ghost">📍 {decision.city}</span>}
        {decision.realizedCostUSD ? <span className="amount-lg">{formatCompactUSD(decision.realizedCostUSD)} USD</span> : decision.presentValue && decision.presentValue.originalAmount > 0 ? (
          <span className="amount-lg">{formatLocal(decision.presentValue.originalAmount, decision.presentValue.originalCurrency)}</span>
        ) : null}
      </div>
      <ShareButtons title={`${decision.title} (${decision.year}) — ${t("app.name")}`} />

      <section className="card-block">
        <h2>{t("decision.overview")}</h2>
        <div className="kv-table">
          <div className="kv-row"><span className="kv-label">{t("decision.institution")}</span><span className="kv-value">{decision.institution}</span></div>
          <div className="kv-row"><span className="kv-label">{t("decision.status")}</span><span className="kv-value">{t("common.status." + decision.status)}{decision.completionPct !== undefined ? ` · ${decision.completionPct}%` : ""}</span></div>
          <div className="kv-row"><span className="kv-label">{t("decision.actors")}</span><span className="kv-value">
            {actorLinks.map((l, i) => {
              const p = actorsById.get(l.personId) ?? repo.personMap.get(l.personId);
              return (
                <span key={l.personId}>{i > 0 && ", "}<PersonLine person={p} roleHint={roleLabel(l.role)} /></span>
              );
            })}
            {decision.actorIds.length === 0 && "—"}
          </span></div>
          {decision.city && <div className="kv-row"><span className="kv-label">{t("decision.city")}</span><span className="kv-value">{decision.city}</span></div>}
          {decision.category && <div className="kv-row"><span className="kv-label">{t("decision.category")}</span><span className="kv-value">{t("category." + decision.category)}</span></div>}
          {decision.plannedEndYear && <div className="kv-row"><span className="kv-label">{t("decision.plannedEnd")}</span><span className="kv-value">{decision.plannedEndYear}</span></div>}
          {decision.actualEndYear && <div className="kv-row"><span className="kv-label">{t("decision.actualEnd")}</span><span className="kv-value">{decision.actualEndYear}</span></div>}
          {decision.financingSource && <div className="kv-row"><span className="kv-label">{t("decision.financing")}</span><span className="kv-value">{decision.financingSource}</span></div>}
          {decision.contractor && <div className="kv-row"><span className="kv-label">{t("decision.contractor")}</span><span className="kv-value">{decision.contractor}</span></div>}
        </div>
        <div className="kv-row"><span className="kv-label">{tr ? "Doğrulama durumu" : "Verification status"}</span><span className="kv-value"><span className={`badge ${VERIF_CLASS[verification.status]}`}><span className="dot" /> {verificationLabel(verification.status, lang)}</span></span></div>
        {decision.actorRoles && decision.actorRoles.length > 0 && (
          <div className="kv-row"><span className="kv-label">{tr ? "Aktör rolleri" : "Actor roles"}</span><span className="kv-value">
            {decision.actorRoles.map((l) => `${repo.personMap.get(l.personId)?.name ?? l.personId} (${roleLabel(l.role)})`).join(" · ")}
          </span></div>
        )}
        {decision.subContractors && decision.subContractors.length > 0 && (
          <div className="kv-row"><span className="kv-label">{tr ? "Alt yükleniciler" : "Subcontractors"}</span><span className="kv-value">{decision.subContractors.join(", ")}</span></div>
        )}
        <p className="purpose"><strong>{t("decision.purpose")}:</strong> {decision.purpose}</p>
        {decision.economicImpact && <p><strong>{t("decision.economicImpact")}:</strong> {decision.economicImpact}</p>}
        {decision.benefits && <p><strong>{t("decision.benefits")}:</strong> {decision.benefits}</p>}
        {decision.delayNote && <p><strong>⏳ {t("decision.delayNote")}:</strong> {decision.delayNote}</p>}
        {decision.cancellationReason && <p><strong>⛔ {t("decision.cancellationReason")}:</strong> {decision.cancellationReason}</p>}
        <p><Link className="chip-btn" to={`/complaints?subject=${encodeURIComponent(decision.title)}&project=${decision.id}`}>⚠ {t("actor.complainBtn")}{projectComplaints.length > 0 ? ` (${projectComplaints.length})` : ""}</Link></p>
        <p className="muted small">ℹ {lang === "tr"
          ? "Maliyet tek başına başarı ölçüsü değildir; faydalar ve parasal olmayan sonuçlar da yukarıda gösterilir."
          : "Cost alone does not judge success; benefits and non-monetary outcomes are shown above too."}</p>
      </section>

      <PresentValuePanel analysis={analysis} />

      <section className="card-block">
        <h2>{tr ? "Veri eksikliği göstergesi" : "Data-gap indicator"}</h2>
        <p className="muted small">{gapShort(gaps, lang)}</p>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>{tr ? "Alan" : "Field"}</th><th>{tr ? "Durum" : "Status"}</th></tr></thead>
            <tbody>
              {gaps.items.map((g) => (
                <tr key={g.key}>
                  <td>{tr ? g.labelTr : g.labelEn}</td>
                  <td>
                    <span className={"badge " + (g.state === "present" ? "badge-official" : g.state === "unverified" ? "badge-estimated" : "badge-missing")}>
                      <span className="dot" />{g.state === "present" ? (tr ? "kayıtlı" : "recorded") : g.state === "unverified" ? (tr ? "doğrulanamadı" : "unverified") : (tr ? "kamuya açıklanmamış" : "not disclosed")}
                    </span>
                    {g.detail && <span className="muted small"> · {g.detail}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {(decision.budgetRevisions ?? []).length > 0 && (
        <section className="card-block">
          <h2>{tr ? "Bütçe revizyonları" : "Budget revisions"}</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{tr ? "Yıl" : "Year"}</th><th>{tr ? "Tutar" : "Amount"}</th><th>{tr ? "Not" : "Note"}</th><th>{tr ? "Kaynak" : "Source"}</th></tr></thead>
              <tbody>
                {(decision.budgetRevisions ?? []).map((r, i) => (
                  <tr key={i}>
                    <td>{r.year}</td>
                    <td>{r.amountLocal != null ? formatLocal(r.amountLocal, r.currency ?? country?.currency.code ?? "USD") : r.amountUSD ? formatCompactUSD(r.amountUSD) : "—"}</td>
                    <td>{r.note ?? "—"}</td>
                    <td>{r.sourceId ? repo.sourceMap.get(r.sourceId)?.publisher ?? r.sourceId : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {(decision.tenderDocuments ?? []).length > 0 && (
        <section className="card-block">
          <h2>{tr ? "İhale belgeleri" : "Tender documents"}</h2>
          <ul className="plain-list">
            {(decision.tenderDocuments ?? []).map((doc) => (
              <li key={doc.url}><a href={doc.url} target="_blank" rel="noopener noreferrer">{doc.title} ↗</a>{doc.date ? <span className="muted small"> · {doc.date}</span> : null}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="card-block">
        <h2>{t("decision.sources")}</h2>
        <SourceList ids={decision.sourceIds} />
        {verification.fromRecord && verification.note && <p className="muted small">{verification.note}</p>}
      </section>

      {contacts.length > 0 && (
        <section className="card-block">
          <h2>{t("accountability.contacts")}</h2>
          <ul className="plain-list">
            {contacts.map((c) => <li key={c.url}><a href={c.url} target="_blank" rel="noopener noreferrer">{c.label} ↗</a></li>)}
          </ul>
          <p className="muted small">{t("accountability.contactNote")}</p>
          <Link to="/accountability" className="btn btn-primary btn-sm">{t("nav.accountability")}</Link>
        </section>
      )}

      <section>
        <h2>{t("decision.relatedDecisions")}</h2>
        {relatedList.length ? (
          <div className="grid cards-grid">{relatedList.map((d) => d && <DecisionCard key={d.id} decision={d} />)}</div>
        ) : <p className="muted">—</p>}
      </section>
    </div>
  );
}
