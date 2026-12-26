import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import { PersonAvatar } from "@/components/Cards";
import { SourceList } from "@/components/SourceList";
import { budgetRows, budgetTotals } from "@/lib/budget";
import { projectGaps, gapShort, recordVerification } from "@/lib/verification";
import { formatCompactUSD, formatPercent } from "@/lib/format";
import type { Decision, Promise as PromiseRec } from "@/data/types";

export function InstitutionsScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [q, setQ] = useState("");
  const [countryId, setCountryId] = useState("all");

  const list = useMemo(() => {
    if (!repo) return [];
    const needle = q.trim().toLowerCase();
    return repo.institutions.filter((i) => {
      if (countryId !== "all" && !i.countryIds.includes(countryId)) return false;
      if (needle && !i.name.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [repo, q, countryId]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  return (
    <div>
      <PageHeader
        title={tr ? "Kurumlar" : "Institutions"}
        sub={tr
          ? "Kurum profilleri yalnızca proje ve vaat kayıtlarında adı geçen kurumlardan otomatik üretilir. Kurum başına projeler, belgeli bütçeler, aktörler ve kaynaklar tek sayfada görünür."
          : "Institution profiles are generated only from institutions named in project and promise records. Every page shows projects, documented budgets, actors and sources."}
      />
      <div className="filter-row rank-controls">
        <input type="search" className="rank-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? "Kurum ara…" : "Search institutions…"} aria-label={tr ? "Kurum ara" : "Search institutions"} />
        <label className="muted small">
          {t("rank.byCountry")}{" "}
          <select value={countryId} onChange={(e) => setCountryId(e.target.value)}>
            <option value="all">{t("rank.allCountries")}</option>
            {repo.countries.map((c) => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
          </select>
        </label>
        <span className="muted small">{list.length} / {repo.institutions.length}</span>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{tr ? "Kurum" : "Institution"}</th>
              <th>{t("rank.byCountry")}</th>
              <th>{t("rank.projectsN")}</th>
              <th>{tr ? "Tamamlanan" : "Completed"}</th>
              <th>{tr ? "Sürüyor" : "Ongoing"}</th>
              <th>{tr ? "Açıklanan (USD)" : "Announced (USD)"}</th>
              <th>{tr ? "Gerçekleşen (USD)" : "Realized (USD)"}</th>
              <th>{tr ? "Aktör" : "Actors"}</th>
              <th>{tr ? "Vaat" : "Promises"}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((i) => (
              <tr key={i.key}>
                <td><Link to={`/institution/${i.key}`}><strong>{i.name}</strong></Link></td>
                <td>{i.countryIds.map((id) => repo.countryMap.get(id)).filter(Boolean).map((c) => `${c!.flag} ${c!.name}`).join(", ") || "—"}</td>
                <td>{i.projectIds.length}</td>
                <td>{i.completed}</td>
                <td>{i.ongoing}</td>
                <td>{i.announcedUSD ? formatCompactUSD(i.announcedUSD) : "—"}</td>
                <td>{i.realizedUSD ? formatCompactUSD(i.realizedUSD) : "—"}</td>
                <td>{i.actorIds.length}</td>
                <td>{i.promiseIds.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length === 0 && <p className="muted">{tr ? "Kurum kaydı bulunamadı." : "No institution found."}</p>}
    </div>
  );
}

export function InstitutionScreen() {
  const { key } = useParams<{ key: string }>();
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";

  const inst = key && repo ? repo.institutionMap.get(key) : undefined;

  const projects = useMemo<Decision[]>(() => {
    if (!inst || !repo) return [];
    const out: Decision[] = [];
    for (const id of inst.projectIds) {
      const d = repo.decisionMap.get(id);
      if (d) out.push(d);
    }
    return out.sort((a, b) => b.year - a.year);
  }, [inst, repo]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;
  if (!inst) {
    return (
      <div>
        <PageHeader back="/institutions" title={tr ? "Kurum bulunamadı" : "Institution not found"} />
        <p className="muted"><Link to="/institutions">{tr ? "Kurumlar" : "Institutions"} →</Link></p>
      </div>
    );
  }

  const totals = budgetTotals(budgetRows(projects, repo.countryMap, repo.sourceMap, repo.currentYear));
  const promises = inst.promiseIds
    .map((id) => repo.promises.find((p) => p.id === id))
    .filter((p): p is PromiseRec => Boolean(p));
  const actors = inst.actorIds.map((id) => repo.personMap.get(id)).filter(Boolean);
  const countries = inst.countryIds.map((id) => repo.countryMap.get(id)).filter(Boolean);
  const gaps = projects.map((d) => ({ d, g: projectGaps(d, repo.sourceMap) }));
  const missingFields = new Set<string>();
  for (const { g } of gaps) for (const it of g.items) if (it.state === "missing") missingFields.add(tr ? it.labelTr : it.labelEn);

  return (
    <div>
      <PageHeader back="/institutions" title={inst.name} sub={countries.map((c) => `${c!.flag} ${c!.name}`).join(" · ")} />
      <div className="hero-stats rank-stats">
        <div><strong>{projects.length}</strong><span>{t("rank.projectsN")}</span></div>
        <div><strong>{totals.announcedUSD ? formatCompactUSD(totals.announcedUSD) : "—"}</strong><span>{tr ? "açıklanan bütçe" : "announced budget"}</span></div>
        <div><strong>{totals.realizedUSD ? formatCompactUSD(totals.realizedUSD) : "—"}</strong><span>{tr ? "gerçekleşen harcama" : "realized spending"}</span></div>
        <div><strong>{promises.length}</strong><span>{tr ? "vaat kaydı" : "promise records"}</span></div>
      </div>

      <section className="card-block">
        <h2>{tr ? "Projeler" : "Projects"}</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{tr ? "Proje" : "Project"}</th>
                <th>{tr ? "Yıl" : "Year"}</th>
                <th>{t("rank.status")}</th>
                <th>{tr ? "İlk bütçe" : "Initial budget"}</th>
                <th>{tr ? "Gerçekleşen" : "Realized"}</th>
                <th>{tr ? "Veri kapsamı" : "Data coverage"}</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((d) => {
                const ver = recordVerification(d, repo.sourceMap, repo.currentYear, { ongoing: d.status === "ongoing" });
                return (
                  <tr key={d.id}>
                    <td><Link to={`/decision/${d.id}`}>{d.title}</Link></td>
                    <td>{d.year}</td>
                    <td>{t("common.status." + d.status)}</td>
                    <td>{d.initialBudgetUSD ? formatCompactUSD(d.initialBudgetUSD) : "—"}</td>
                    <td>{d.realizedCostUSD ? formatCompactUSD(d.realizedCostUSD) : <span className="token-missing">{tr ? "açıklanmadı" : "not disclosed"}</span>}</td>
                    <td><span className="muted small">{gapShort(projectGaps(d, repo.sourceMap), lang)}</span>{ver.status === "stale" && <span className="badge badge-estimated sm" style={{ marginLeft: 6 }}>{tr ? "güncel değil" : "stale"}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {promises.length > 0 && (
        <section className="card-block">
          <h2>{tr ? "Kuruma bağlı vaatler" : "Promises tied to this institution"}</h2>
          <ul className="plain-list">
            {promises.map((p) => (
              <li key={p.id}>
                <strong>{p.title}</strong> <span className="muted small">({p.announcedYear}) · {p.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {actors.length > 0 && (
        <section className="card-block">
          <h2>{tr ? "İlgili siyasi aktörler" : "Related political actors"}</h2>
          <div className="filter-row">
            {actors.map((a) => (
              <Link key={a!.id} to={`/person/${a!.id}`} className="chip-btn">
                <PersonAvatar person={a!} className="xs" /> {a!.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="card-block">
        <h2>{tr ? "Veri eksikliği göstergesi" : "Data-gap indicator"}</h2>
        <p className="muted small">
          {tr
            ? "Bu kurumun proje kayıtlarında hiçbir kaynakta bulunmayan alanlar:"
            : "Fields that no source covers in this institution's project records:"}
        </p>
        <p>{missingFields.size ? [...missingFields].join(" · ") : (tr ? "Tüm izlenen alanlar en az bir kayıtta mevcut." : "All tracked fields exist in at least one record.")}</p>
        <p className="muted small">
          {tr
            ? `Toplam belgeli aşım: ${totals.excessUSD ? formatCompactUSD(totals.excessUSD) : "—"} · Veri bulunan proje: ${totals.withBoth}/${projects.length}.`
            : `Documented overrun: ${totals.excessUSD ? formatCompactUSD(totals.excessUSD) : "—"} · Projects with both budgets: ${totals.withBoth}/${projects.length}.`}
        </p>
      </section>

      <section className="card-block">
        <h2>{t("decision.sources")}</h2>
        <SourceList ids={inst.sourceIds} />
      </section>

      <p className="note-box">
        ⚠ <Link to={`/complaints?subject=${encodeURIComponent((tr ? "Şikâyet: " : "Complaint: ") + inst.name)}`}>
          {tr ? "Bu kurum hakkında vatandaş başvurusu oluştur" : "File a citizen complaint about this institution"}
        </Link>
      </p>
      <p className="muted small">{tr ? "Açıklanan bütçe toplamı tek başına kurumun başarısı ya da başarısızlığı değildir." : "An announced budget total alone is not a measure of an institution's success or failure."}</p>
      <p className="muted small">{formatPercent(totals.count ? (totals.withBoth / Math.max(1, totals.count)) * 100 : 0, 0)} {tr ? "projede iki bütçe de belgeli." : "of projects have both budgets documented."}</p>
    </div>
  );
}
