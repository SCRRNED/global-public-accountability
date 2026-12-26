import { Link, useParams } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { DecisionCard, PersonAvatar } from "@/components/Cards";
import { PartyChips } from "@/components/PartyChip";
import { PageHeader } from "@/components/Layout";
import { ShareButtons } from "@/components/ShareButtons";
import { formatPercent, formatCompactUSD } from "@/lib/format";
import { personDamage, displayScore } from "@/lib/score";
import { actorStats, officeNetwork } from "@/lib/actorStats";
import type { PersonImage } from "@/data/types";

export function PersonScreen() {
  const { id } = useParams<{ id: string }>();
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error) return <div className="state-box error">⚠ {error}</div>;
  const person = id ? repo?.personMap.get(id) : undefined;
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
  const related = [...repo.decisionMap.values()].filter((d) => d.actorIds.includes(person.id)).sort((a, b) => b.year - a.year);
  const partyIds = Array.from(new Set(terms.map((x) => x.partyId).filter(Boolean) as string[]));
  const damage = personDamage(person.id, repo.decisionMap.values());
  const dScore = displayScore(damage.totalPoints);
  const stats = actorStats(person.id, repo.decisionMap.values(), repo.promises);
  const network = officeNetwork(person.id, repo.termsByPerson, repo.personMap, repo.terms);
  const myPromises = repo.promisesByPerson.get(person.id) ?? [];

  // Economic context: year-records overlapping this person's tenure
  const contextYears = (repo.yearsByCountry.get(person.countryId) ?? []).filter((y) =>
    terms.some((term) => term.startYear <= y.year && y.year <= (term.endYear ?? repo.currentYear))
  );

  return (
    <div>
      <PageHeader back={country ? `/country/${country.id}` : "/countries"} title={person.name} />
      <div className="profile-head">
        <PersonAvatar person={person} className="lg" />
        <div>
          <div className="profile-sub">
            {country && <Link to={`/country/${country.id}`}>{country.flag} {country.name}</Link>}
            {person.born && <span className="muted"> · {lang === "tr" ? "Doğum" : "Born"} {person.born}</span>}
          </div>
          <PartyChips ids={partyIds} />
          <div className="profile-roles">
            {terms.map((term) => (
              <span key={term.id} className="tag">{term.position}: {term.startYear}–{term.endYear ?? (lang === "tr" ? "günümüz" : "present")}</span>
            ))}
          </div>
          <ShareButtons title={person.name + " — " + t("app.name")} />
          <div className="filter-row" style={{ marginTop: 8 }}>
            <Link className="chip-btn" to={`/complaints?person=${person.id}`}>⚠ {t("actor.complainBtn")}</Link>
            <Link className="chip-btn" to={`/accountability?subject=${encodeURIComponent(lang === "tr" ? "Düzeltme: " + person.name : "Correction: " + person.name)}`}>✏ {t("actor.correctBtn")}</Link>
          </div>
        </div>
      </div>

      {(person.images?.atStart || person.images?.current) && (
        <section className="card-block">
          <h2>{t("person.photos")}</h2>
          <div className="photo-grid">
            {person.images?.atStart && (
              <PhotoFigure
                rec={person.images.atStart}
                label={t("person.photoStart")}
                sub={terms[0] ? `${terms[0].position}, ${terms[0].startYear}` : undefined}
                altName={person.name}
              />
            )}
            {person.images?.current && (
              <PhotoFigure
                rec={person.images.current}
                label={t("person.photoCurrent")}
                sub={terms.length ? `${terms[terms.length - 1].position}, ${terms[terms.length - 1].startYear}–${terms[terms.length - 1].endYear ?? (lang === "tr" ? "günümüz" : "present")}` : undefined}
                altName={person.name}
              />
            )}
          </div>
          <p className="muted small">{t("person.photoNote")}</p>
        </section>
      )}

      <section className="card-block">
        <h2>{t("person.bio")}</h2>
        <p>{person.bio}</p>
        {person.otherRoles && person.otherRoles.length > 0 && (
          <p className="muted">{person.otherRoles.join(" · ")}</p>
        )}
      </section>

      <section className="card-block">
        <h2>{t("person.terms")}</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>{lang === "tr" ? "Görev" : "Position"}</th><th>{t("person.tenure")}</th><th>{lang === "tr" ? "Parti" : "Party"}</th><th>{t("person.governments")}</th></tr></thead>
            <tbody>
              {terms.map((term) => {
                const party = term.partyId ? repo.partyMap.get(term.partyId) : undefined;
                return (
                  <tr key={term.id}>
                    <td>{term.position}{term.note && <span className="muted small"> — {term.note}</span>}</td>
                    <td>{term.startYear}{term.startMonth ? "/" + term.startMonth : ""} – {term.endYear ? term.endYear + (term.endMonth ? "/" + term.endMonth : "") : (lang === "tr" ? "günümüz" : "present")}</td>
                    <td>{party ? party.abbreviation ?? party.name : "—"}</td>
                    <td>{term.governmentLabel ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small">ℹ {lang === "tr"
          ? "Bu profil geçmiş görevleri de gösterir. Bir kararın mali sonucu belgelenmişse karar sayfasında gösterilir; doğrudan sorumluluk kanıtlanmamış zararlar kişiye otomatik yüklenmez."
          : "This profile shows past offices too. A decision's financial result is shown on its decision page when documented; unproven harm is never auto-attributed to a person."}</p>
      </section>

      <section className="card-block">
        <h2>{t("actor.statsTitle")}</h2>
        <div className="kpi-grid">
          <div><strong>{stats.projectsTotal}</strong><span>{t("rank.projectsN")}</span></div>
          <div><strong>{stats.completed}</strong><span>{lang === "tr" ? "Tamamlanan" : "Completed"}</span></div>
          <div><strong>{stats.ongoing}</strong><span>{lang === "tr" ? "Devam eden" : "Ongoing"}</span></div>
          <div><strong>{stats.cancelled}</strong><span>{lang === "tr" ? "İptal" : "Cancelled"}</span></div>
          <div><strong>{stats.delayedOrStalled}</strong><span>{lang === "tr" ? "Gecikmede/durdu" : "Delayed/stalled"}</span></div>
          <div><strong>{stats.announcedBudgetUSD > 0 ? formatCompactUSD(stats.announcedBudgetUSD) : "—"}</strong><span>{lang === "tr" ? "Açıklanan bütçe toplamı" : "Announced budgets total"}</span></div>
          <div><strong>{stats.realizedUSD > 0 ? formatCompactUSD(stats.realizedUSD) : "—"}</strong><span>{lang === "tr" ? "Gerçekleşen harcama" : "Realized spending"}</span></div>
          <div><strong>{stats.excessUSD > 0 ? formatCompactUSD(stats.excessUSD) : "—"}</strong><span>{t("person.scoreExcess")}</span></div>
          <div><strong>{stats.lossUSD > 0 ? formatCompactUSD(stats.lossUSD) : "—"}</strong><span>{t("person.scoreLoss")}</span></div>
          <div><strong>{stats.promisesTotal > 0 ? `${stats.promisesCompleted}/${stats.promisesTotal}` : "—"}</strong><span>{lang === "tr" ? "Vaat: tamamlanan/toplam" : "Promises: completed/total"}</span></div>
        </div>
        <p className="muted small">{t("actor.statsNote")}</p>
      </section>

      {(network.predecessors.length > 0 || network.successors.length > 0) && (
        <section className="card-block">
          <h2>{lang === "tr" ? "Görev zinciri" : "Office chain"}</h2>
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
          <p className="muted small">{lang === "tr" ? "Bir proje birden fazla yönetici döneminde gerçekleşmiş olabilir; sorumluluk dönemlere göre değerlendirilmelidir." : "A project may span several office-holders; responsibility should be assessed by period."}</p>
        </section>
      )}

      {related.length > 0 && (
        <section className="card-block score-card">
          <h2>{t("person.scoreTitle")}</h2>
          <div className="score-head">
            <span className={"score-badge big" + (dScore < 0 ? " neg" : dScore > 0 ? " pos" : "")}>{dScore > 0 ? `+${dScore}` : dScore}</span>
            <div className="kpi-grid score-kpis">
              <div><strong>{damage.excessUSD > 0 ? formatCompactUSD(damage.excessUSD) : "—"}</strong><span>{t("person.scoreExcess")}</span></div>
              <div><strong>{damage.lossUSD > 0 ? formatCompactUSD(damage.lossUSD) : "—"}</strong><span>{t("person.scoreLoss")}</span></div>
              <div><strong>{damage.decisionCount}</strong><span>{t("person.scoreProjects")} ({damage.costedCount} {t("person.scoreCosted")})</span></div>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{t("rank.projects")}</th><th>{t("rank.overrun")}</th><th>{t("rank.excess")}</th><th>{t("rank.loss")}</th><th>{t("rank.score")}</th></tr></thead>
              <tbody>
                {[...damage.byDecision].sort((a, b) => b.points - a.points).map((x) => (
                  <tr key={x.decisionId}>
                    <td><Link to={`/decision/${x.decisionId}`}>{x.decision.title}</Link></td>
                    <td>{x.overrunPct != null ? formatPercent(x.overrunPct) : "—"}</td>
                    <td>{x.excessUSD != null && x.excessUSD > 0 ? formatCompactUSD(x.excessUSD) : "—"}</td>
                    <td>{x.lossUSD > 0 ? formatCompactUSD(x.lossUSD) : "—"}</td>
                    <td>{displayScore(x.points)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">{t("person.scoreNote")} <Link to="/ranking">{t("rank.title")} →</Link></p>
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
                {lang === "tr" ? "Açıklanma" : "Announced"} {pr.announcedYear}
                {pr.targetYear ? ` · ${lang === "tr" ? "Hedef" : "Target"} ${pr.targetYear}` : ""}
                {pr.plannedBudgetUSD ? ` · ${formatCompactUSD(pr.plannedBudgetUSD)}` : ""}
              </p>
              {pr.evidenceNote && <p className="note-box small"><strong>{lang === "tr" ? "Kanıt: " : "Evidence: "}</strong>{pr.evidenceNote}</p>}
            </article>
          ))}
          <p className="muted small"><Link to="/promises">{t("promises.title")} →</Link></p>
        </section>
      )}

      <section className="card-block">
        <h2>{t("person.context")}</h2>
        {contextYears.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{lang === "tr" ? "Yıl" : "Year"}</th><th>{lang === "tr" ? "GSYİH" : "GDP"}</th><th>{t("chart.inflation")}</th><th>{t("chart.debt")}</th><th>{lang === "tr" ? "Büyüme" : "Growth"}</th></tr></thead>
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
