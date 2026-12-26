import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { DecisionCard, PersonAvatar } from "@/components/Cards";
import { PartyChips } from "@/components/PartyChip";
import { PageHeader } from "@/components/Layout";
import { ShareButtons } from "@/components/ShareButtons";
import { formatPercent, formatCompactUSD, formatLocal } from "@/lib/format";
import { actorStats, officeNetwork } from "@/lib/actorStats";
import { actorGaps, recordVerification, verificationLabel, gapShort } from "@/lib/verification";
import { loadComplaints, type Complaint } from "@/lib/complaints";
import type { PersonImage, VerificationStatus } from "@/data/types";

const VERIF_CLASS: Record<VerificationStatus, string> = {
  "official-verified": "badge-official",
  "multi-source": "badge-verified",
  "citizen-reported": "badge-estimated",
  pending: "badge-estimated",
  insufficient: "badge-missing",
  conflicting: "badge-missing",
  stale: "badge-estimated",
};

export function PersonScreen() {
  const { id } = useParams<{ id: string }>();
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [complaints, setComplaints] = useState<Complaint[]>([]);

  useEffect(() => setComplaints(loadComplaints()), []);

  const person = id && repo ? repo.personMap.get(id) : undefined;

  const related = useMemo(
    () =>
      repo && person
        ? [...repo.decisionMap.values()].filter((d) => d.actorIds.includes(person.id)).sort((a, b) => b.year - a.year)
        : [],
    [repo, person],
  );

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error) return <div className="state-box error">⚠ {error}</div>;
  if (!repo || !person) {
    return (
      <div>
        <PageHeader back="/countries" title={t("person.notFound")} />
        <p className="muted"><Link to="/countries">{t("nav.countries")} →</Link></p>
      </div>
    );
  }

  const country = repo.countryMap.get(person.countryId);
  const terms = [...(repo.termsByPerson.get(person.id) ?? [])].sort((a, b) => a.startYear - b.startYear);
  const partyIds = Array.from(new Set(terms.map((x) => x.partyId).filter(Boolean) as string[]));
  const stats = actorStats(person.id, related, repo.promises);
  const network = officeNetwork(person.id, repo.termsByPerson, repo.personMap, repo.terms);
  const myPromises = repo.promisesByPerson.get(person.id) ?? [];
  const myComplaints = complaints.filter((c) => c.personId === person.id);
  const gaps = actorGaps({
    person,
    terms,
    decisions: related,
    promises: myPromises,
    sourceMap: repo.sourceMap,
    citizenComplaints: myComplaints.length,
    citizenResponses: myComplaints.filter((c) => c.status !== "open").length,
  });
  const institutions = Array.from(new Set(related.map((d) => d.institution))).map((name) =>
    repo.institutions.find((i) => i.name === name),
  ).filter(Boolean);
  const coActors = Array.from(
    new Set(related.flatMap((d) => d.actorIds).filter((aid) => aid !== person.id)),
  ).map((aid) => repo.personMap.get(aid)).filter(Boolean).slice(0, 12);

  const contextYears = (repo.yearsByCountry.get(person.countryId) ?? []).filter((y) =>
    terms.some((term) => term.startYear <= y.year && y.year <= (term.endYear ?? repo.currentYear)),
  );

  return (
    <div>
      <PageHeader back={country ? `/country/${country.id}` : "/countries"} title={person.name} />
      <div className="profile-head">
        <PersonAvatar person={person} className="lg" />
        <div>
          <div className="profile-sub">
            {country && <Link to={`/country/${country.id}`}>{country.flag} {country.name}</Link>}
            {person.born && <span className="muted"> · {tr ? "Doğum" : "Born"} {person.born}</span>}
          </div>
          <PartyChips ids={partyIds} />
          <div className="profile-roles">
            {terms.map((term) => (
              <span key={term.id} className="tag">{term.position}: {term.startYear}–{term.endYear ?? (tr ? "günümüz" : "present")}</span>
            ))}
          </div>
          <ShareButtons title={person.name + " — " + t("app.name")} />
          <div className="filter-row" style={{ marginTop: 8 }}>
            <Link className="chip-btn" to={`/complaints?person=${person.id}`}>⚠ {t("actor.complainBtn")}</Link>
            <Link className="chip-btn" to={`/accountability?subject=${encodeURIComponent((tr ? "Düzeltme: " : "Correction: ") + person.name)}`}>✏ {t("actor.correctBtn")}</Link>
          </div>
        </div>
      </div>

      {/* Data-gap indicator — one block per profile */}
      <section className="card-block">
        <h2>{tr ? "Veri eksikliği göstergesi" : "Data-gap indicator"}</h2>
        <p className="muted small">
          {tr
            ? "Aşağıdaki alanlar bu profilde kayıtlı, kamuya açıklanmamış veya doğrulanamamış olarak ayrı gösterilir. Eksik alanlar tahminle doldurulmaz."
            : "Each field below is marked as recorded, not publicly disclosed, or not verified. Missing fields are never filled by guessing."}
        </p>
        <div className="kpi-grid">
          <div className="kpi"><div className="kpi-label">{tr ? "Kayıtlı alan" : "Recorded fields"}</div><div className="kpi-value">{gaps.present}/{gaps.items.length}</div></div>
          <div className="kpi"><div className="kpi-label">{tr ? "Kamuya açıklanmamış" : "Not disclosed"}</div><div className="kpi-value">{gaps.missing}</div></div>
          <div className="kpi"><div className="kpi-label">{tr ? "Doğrulanamamış" : "Not verified"}</div><div className="kpi-value">{gaps.unverified}</div></div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>{tr ? "Alan" : "Field"}</th><th>{tr ? "Durum" : "Status"}</th><th>{tr ? "Not" : "Note"}</th></tr></thead>
            <tbody>
              {gaps.items.map((g) => (
                <tr key={g.key}>
                  <td>{tr ? g.labelTr : g.labelEn}</td>
                  <td>
                    <span className={"badge " + (g.state === "present" ? "badge-official" : g.state === "unverified" ? "badge-estimated" : "badge-missing")}>
                      <span className="dot" />
                      {g.state === "present" ? (tr ? "kayıtlı" : "recorded") : g.state === "unverified" ? (tr ? "doğrulanamadı" : "unverified") : (tr ? "açıklanmadı" : "not disclosed")}
                    </span>
                  </td>
                  <td className="muted small">{g.detail ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {(person.images?.atStart || person.images?.current) && (
        <section className="card-block">
          <h2>{t("person.photos")}</h2>
          <div className="photo-grid">
            {person.images?.atStart && (
              <PhotoFigure rec={person.images.atStart} label={t("person.photoStart")} sub={terms[0] ? `${terms[0].position}, ${terms[0].startYear}` : undefined} altName={person.name} />
            )}
            {person.images?.current && (
              <PhotoFigure rec={person.images.current} label={t("person.photoCurrent")} sub={terms.length ? `${terms[terms.length - 1].position}, ${terms[terms.length - 1].startYear}–${terms[terms.length - 1].endYear ?? (tr ? "günümüz" : "present")}` : undefined} altName={person.name} />
            )}
          </div>
          <p className="muted small">{t("person.photoNote")}</p>
        </section>
      )}

      <section className="card-block">
        <h2>{t("person.bio")}</h2>
        <p>{person.bio}</p>
        {person.otherRoles && person.otherRoles.length > 0 && <p className="muted">{person.otherRoles.join(" · ")}</p>}
        <div className="kv-table">
          <div className="kv-row"><span className="kv-label">{tr ? "Resmî internet sitesi" : "Official website"}</span><span className="kv-value">{person.officialWebsite ? <a href={person.officialWebsite} target="_blank" rel="noopener noreferrer">{person.officialWebsite} ↗</a> : <span className="token-missing">{tr ? "kamuya açıklanmamış" : "not disclosed"}</span>}</span></div>
          <div className="kv-row"><span className="kv-label">{tr ? "Sosyal medya" : "Social media"}</span><span className="kv-value">{(person.socialMedia ?? []).length ? person.socialMedia!.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" style={{ marginRight: 10 }}>{s.label} ↗</a>) : <span className="token-missing">{tr ? "kamuya açıklanmamış" : "not disclosed"}</span>}</span></div>
          <div className="kv-row"><span className="kv-label">{tr ? "Mal varlığı beyanı" : "Asset declaration"}</span><span className="kv-value">{(person.assetDeclarations ?? []).length ? person.assetDeclarations!.map((a) => <span key={a.year} style={{ marginRight: 10 }}>{a.year}{a.url ? <> · <a href={a.url} target="_blank" rel="noopener noreferrer">{tr ? "belge" : "document"} ↗</a></> : ""}</span>) : <span className="token-missing">{tr ? "kayıtlı beyan yok" : "no recorded declaration"}</span>}</span></div>
        </div>
      </section>

      <section className="card-block">
        <h2>{t("person.terms")}</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>{tr ? "Görev" : "Position"}</th><th>{t("person.tenure")}</th><th>{tr ? "Parti" : "Party"}</th><th>{t("person.governments")}</th></tr></thead>
            <tbody>
              {terms.map((term) => {
                const party = term.partyId ? repo.partyMap.get(term.partyId) : undefined;
                return (
                  <tr key={term.id}>
                    <td>{term.position}{term.note && <span className="muted small"> — {term.note}</span>}</td>
                    <td>{term.startYear}{term.startMonth ? "/" + term.startMonth : ""} – {term.endYear ? term.endYear + (term.endMonth ? "/" + term.endMonth : "") : (tr ? "günümüz" : "present")}</td>
                    <td>{party ? party.abbreviation ?? party.name : "—"}</td>
                    <td>{term.governmentLabel ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small"><Link to={`/compare?country=${person.countryId}`}>{tr ? "Aynı görevi yürüten diğer dönemlerle karşılaştır" : "Compare with other terms of the same office"} →</Link></p>
      </section>

      <section className="card-block">
        <h2>{t("actor.statsTitle")}</h2>
        <div className="kpi-grid">
          <div><strong>{stats.projectsTotal}</strong><span>{t("rank.projectsN")}</span></div>
          <div><strong>{stats.completed}</strong><span>{tr ? "Tamamlanan" : "Completed"}</span></div>
          <div><strong>{stats.ongoing}</strong><span>{tr ? "Devam eden" : "Ongoing"}</span></div>
          <div><strong>{stats.cancelled}</strong><span>{tr ? "İptal" : "Cancelled"}</span></div>
          <div><strong>{stats.delayedOrStalled}</strong><span>{tr ? "Gecikmede/durdu" : "Delayed/stalled"}</span></div>
          <div><strong>{stats.announcedBudgetUSD > 0 ? formatCompactUSD(stats.announcedBudgetUSD) : "—"}</strong><span>{tr ? "Açıklanan bütçe toplamı" : "Announced budgets total"}</span></div>
          <div><strong>{stats.realizedUSD > 0 ? formatCompactUSD(stats.realizedUSD) : "—"}</strong><span>{tr ? "Gerçekleşen harcama" : "Realized spending"}</span></div>
          <div><strong>{stats.excessUSD > 0 ? formatCompactUSD(stats.excessUSD) : "—"}</strong><span>{tr ? "Belgeli bütçe aşımı" : "Documented overrun"}</span></div>
          <div><strong>{myPromises.length > 0 ? `${stats.promisesCompleted}/${stats.promisesTotal}` : "—"}</strong><span>{tr ? "Vaat: tamamlanan/toplam" : "Promises: completed/total"}</span></div>
          <div><strong>{myComplaints.length}</strong><span>{tr ? "Bu cihazdaki başvuru" : "Complaints on this device"}</span></div>
        </div>
        <p className="muted small">{t("actor.statsNote")}</p>
        <p className="muted small">
          {tr ? "Bağlı kaynak sayısı: " : "Linked sources: "}
          {new Set([...related.flatMap((d) => d.sourceIds), ...myPromises.flatMap((p) => p.sourceIds)]).size}
        </p>
      </section>

      {(network.predecessors.length > 0 || network.successors.length > 0) && (
        <section className="card-block">
          <h2>{tr ? "Görev zinciri" : "Office chain"}</h2>
          {network.predecessors.length > 0 && (
            <p><span className="muted small">{t("actor.predecessors")}: </span>
              {network.predecessors.map((pp) => (
                <span key={pp.id} className="src-chip-sm"><Link to={`/person/${pp.id}`}><PersonAvatar person={pp} className="xs" /> {pp.name}</Link></span>
              ))}
            </p>
          )}
          {network.successors.length > 0 && (
            <p><span className="muted small">{t("actor.successors")}: </span>
              {network.successors.map((pp) => (
                <span key={pp.id} className="src-chip-sm"><Link to={`/person/${pp.id}`}><PersonAvatar person={pp} className="xs" /> {pp.name}</Link></span>
              ))}
            </p>
          )}
          {coActors.length > 0 && (
            <p style={{ marginTop: 10 }}><span className="muted small">{tr ? "Aynı projelerde kayıtlı diğer aktörler" : "Other actors on the same projects"}: </span>
              {coActors.map((pp) => (
                <span key={pp!.id} className="src-chip-sm"><Link to={`/person/${pp!.id}`}><PersonAvatar person={pp!} className="xs" /> {pp!.name}</Link></span>
              ))}
            </p>
          )}
          {institutions.length > 0 && (
            <p style={{ marginTop: 10 }}><span className="muted small">{tr ? "İlgili kurumlar" : "Related institutions"}: </span>
              {institutions.map((inst) => (
                <span key={inst!.key} className="src-chip-sm"><Link to={`/institution/${inst!.key}`}>{inst!.name}</Link></span>
              ))}
            </p>
          )}
          <p className="muted small">{tr ? "Bir proje birden fazla yönetici döneminde gerçekleşmiş olabilir; sorumluluk dönemlere göre değerlendirilmelidir." : "A project may span several office-holders; responsibility should be assessed by period."}</p>
        </section>
      )}

      {related.length > 0 && (
        <section className="card-block">
          <h2>{tr ? "Belgeli mali veriler" : "Documented financial data"}</h2>
          <p className="muted small">{tr ? "Bu tablo puan değil, proje kayıtlarındaki ham tutarları ve doğrulama durumunu gösterir." : "This table shows raw amounts and verification status from project records, not a score."}</p>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{t("rank.projects")}</th><th>{tr ? "İlk bütçe" : "Initial budget"}</th><th>{tr ? "Gerçekleşen" : "Realized"}</th><th>{t("rank.overrun")}</th><th>{tr ? "Doğrulama" : "Verification"}</th></tr></thead>
              <tbody>
                {related.map((d) => {
                  const excess = d.initialBudgetUSD && d.realizedCostUSD ? d.realizedCostUSD - d.initialBudgetUSD : null;
                  const ver = recordVerification(d, repo.sourceMap, repo.currentYear, { ongoing: d.status === "ongoing" });
                  return (
                    <tr key={d.id}>
                      <td><Link to={`/decision/${d.id}`}>{d.title}</Link> <span className="muted small">· {d.year}</span></td>
                      <td>{d.initialBudgetUSD ? formatCompactUSD(d.initialBudgetUSD) : d.initialBudgetLocal ? formatLocal(d.initialBudgetLocal, country?.currency.code ?? "USD") : "—"}</td>
                      <td>{d.realizedCostUSD ? formatCompactUSD(d.realizedCostUSD) : d.realizedCostLocal ? formatLocal(d.realizedCostLocal, country?.currency.code ?? "USD") : "—"}</td>
                      <td>{excess != null && d.initialBudgetUSD ? `${formatPercent((excess / d.initialBudgetUSD) * 100)}${excess > 0 ? ` · ${formatCompactUSD(excess)}` : ""}` : "—"}</td>
                      <td><span className={`badge ${VERIF_CLASS[ver.status]}`}><span className="dot" /> {verificationLabel(ver.status, lang)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted small">{tr ? "Veri kapsamı: " : "Data coverage: "}{gapShort(gaps, lang)}</p>
        </section>
      )}

      {myPromises.length > 0 && (
        <section className="card-block">
          <h2>{t("actor.promisesTitle")} ({myPromises.length})</h2>
          {myPromises.map((pr) => (
            <article key={pr.id} className="promise-mini">
              <div className="complaint-head">
                <strong>{pr.title}</strong>
                <span className={`badge badge-promise-${pr.status}`}>{pr.status}</span>
              </div>
              <p>{pr.description}</p>
              <p className="muted small">
                {tr ? "Açıklanma" : "Announced"} {pr.announcedYear}
                {pr.targetYear ? ` · ${tr ? "Hedef" : "Target"} ${pr.targetYear}` : ""}
                {pr.plannedBudgetUSD ? ` · ${formatCompactUSD(pr.plannedBudgetUSD)}` : ""}
              </p>
              {pr.evidenceNote && <p className="note-box small"><strong>{tr ? "Kanıt: " : "Evidence: "}</strong>{pr.evidenceNote}</p>}
              {pr.sourceIds.length > 0 && (
                <p className="muted small">
                  {tr ? "Kaynaklar: " : "Sources: "}
                  {pr.sourceIds.map((sid) => {
                    const src = repo.sourceMap.get(sid);
                    return src ? <a key={sid} href={src.url} target="_blank" rel="noopener noreferrer" className="src-chip-sm">{src.title} ↗</a> : null;
                  })}
                </p>
              )}
            </article>
          ))}
          <p className="muted small"><Link to="/promises">{t("promises.title")} →</Link></p>
        </section>
      )}

      {myComplaints.length > 0 && (
        <section className="card-block">
          <h2>{tr ? "Bu cihazdaki başvurular" : "Complaints on this device"} ({myComplaints.length})</h2>
          <ul className="plain-list">
            {myComplaints.map((c) => (
              <li key={c.id}>
                <strong>{c.title}</strong> <span className={`badge badge-complaint-${c.status}`}>{c.status}</span>
                <span className="muted small"> · {c.createdAt.slice(0, 10)}{c.officialResponse ? ` · ${tr ? "resmi yanıt var" : "official reply received"}` : ""}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">{tr ? "Bu kayıtlar yalnızca bu cihazda saklanır ve platformda yayımlanmaz." : "These records are stored on this device only and are not published by the platform."}</p>
        </section>
      )}

      <section className="card-block">
        <h2>{t("person.context")}</h2>
        {contextYears.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{tr ? "Yıl" : "Year"}</th><th>{tr ? "GSYİH" : "GDP"}</th><th>{t("chart.inflation")}</th><th>{t("chart.debt")}</th><th>{tr ? "Büyüme" : "Growth"}</th></tr></thead>
              <tbody>
                {contextYears.map((y) => (
                  <tr key={y.year}>
                    <td><Link to={`/country/${person.countryId}/${y.year}`}>{y.year}</Link></td>
                    <td>{y.economic.gdpNominalUSD ? "$" + (y.economic.gdpNominalUSD / 1e9).toFixed(0) + "B" : "—"}</td>
                    <td>{formatPercent(y.economic.inflationPct)}</td>
                    <td>{formatPercent(y.economic.publicDebtPctGDP)}</td>
                    <td>{formatPercent(y.economic.gdpGrowthPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">—</p>
        )}
      </section>

      <section>
        <h2>{t("person.relatedDecisions")} ({related.length})</h2>
        {related.length ? (
          <div className="grid cards-grid">{related.map((d) => <DecisionCard key={d.id} decision={d} />)}</div>
        ) : (
          <p className="muted">—</p>
        )}
      </section>
    </div>
  );
}

function PhotoFigure({ rec, label, sub, altName }: { rec: PersonImage; label: string; sub?: string; altName: string }) {
  const year = rec.year ?? rec.targetYear;
  return (
    <figure className="photo-card">
      <img src={import.meta.env.BASE_URL + rec.src} alt={`${altName} — ${label}`} loading="lazy" />
      <figcaption>
        <div className="photo-caption-head">
          <strong>{label}</strong>
          {year ? <span className="tag">{year}</span> : null}
        </div>
        {sub && <div className="muted small">{sub}</div>}
        <div className="muted small clamp2" title={rec.credit ?? rec.title}>
          {rec.credit ? `${rec.credit} · ` : ""}
          {rec.license ? `${rec.license} · ` : ""}
          <a href={rec.sourceUrl} target="_blank" rel="noopener noreferrer">Wikimedia Commons ↗</a>
        </div>
      </figcaption>
    </figure>
  );
}
