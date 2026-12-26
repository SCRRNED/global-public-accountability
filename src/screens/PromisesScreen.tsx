import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import { PersonAvatar } from "@/components/Cards";
import { formatCompactUSD } from "@/lib/format";
import type { PromiseStatus } from "@/data/types";

const STATUS_LABELS: Record<PromiseStatus, [string, string]> = {
  announced: ["Açıklandı", "Announced"],
  planned: ["Planlama aşamasında", "Planned"],
  "in-progress": ["Uygulanıyor", "In progress"],
  completed: ["Tamamlandı", "Completed"],
  partial: ["Kısmen tamamlandı", "Partially completed"],
  cancelled: ["İptal edildi / gerçekleşmedi", "Cancelled / not fulfilled"],
  unverified: ["Doğrulanamadı", "Unverified"],
};

export function PromisesScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [countryId, setCountryId] = useState("all");

  const filtered = useMemo(() => {
    if (!repo) return [];
    const needle = q.trim().toLowerCase();
    return repo.promises
      .filter((p) => {
        if (status !== "all" && p.status !== status) return false;
        const person = repo.personMap.get(p.personId);
        const cid = p.countryId ?? person?.countryId;
        if (countryId !== "all" && cid !== countryId) return false;
        if (needle && !(p.title + " " + p.description + " " + (person?.name ?? "")).toLowerCase().includes(needle)) return false;
        return true;
      })
      .sort((a, b) => b.announcedYear - a.announcedYear);
  }, [repo, status, q, countryId]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of repo.promises) c[p.status] = (c[p.status] ?? 0) + 1;
    return c;
  }, [repo]);

  return (
    <div>
      <PageHeader back="/" title={t("promises.title")} />
      <p className="lead">{tr ? "Seçim vaatleri ve kamu taahhütleri; her vaat resmi kaynakla belgelenmiş güncel durumuyla izlenir. Durumlar kanıta dayanır — vaat sayısı tek başına başarı ölçüsü değildir." : "Electoral promises and public pledges tracked against documented outcomes. Statuses rest on evidence — the number of promises alone is not a measure of success."}</p>

      <div className="filter-row rank-controls">
        <input type="search" className="rank-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? "Kişi veya vaat ara…" : "Search person or promise…"} aria-label={tr ? "Ara" : "Search"} />
        <label className="muted small">
          {tr ? "Durum" : "Status"}{" "}
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={tr ? "Durum" : "Status"}>
            <option value="all">{tr ? "Tümü" : "All"} ({repo.promises.length})</option>
            {(Object.keys(STATUS_LABELS) as PromiseStatus[]).map((s) => (
              <option key={s} value={s}>{tr ? STATUS_LABELS[s][0] : STATUS_LABELS[s][1]} ({counts[s] ?? 0})</option>
            ))}
          </select>
        </label>
        <label className="muted small">
          {tr ? "Ülke" : "Country"}{" "}
          <select value={countryId} onChange={(e) => setCountryId(e.target.value)} aria-label={tr ? "Ülke" : "Country"}>
            <option value="all">{tr ? "Tümü" : "All"}</option>
            {repo.countries.map((c) => (
              <option key={c.id} value={c.id}>{c.flag} {c.name}</option>
            ))}
          </select>
        </label>
      </div>

      {filtered.length === 0 && <p className="muted">{tr ? "Bu filtrelere uygun vaat kaydı yok." : "No promise records match these filters."}</p>}

      <div className="complaint-list">
        {filtered.map((p) => {
          const person = repo.personMap.get(p.personId);
          const country = repo.countryMap.get(p.countryId ?? person?.countryId ?? "");
          return (
            <article key={p.id} className="card-block promise-card">
              <div className="complaint-head">
                <strong>{p.title}</strong>
                <span className={`badge badge-promise-${p.status}`}>{tr ? STATUS_LABELS[p.status][0] : STATUS_LABELS[p.status][1]}</span>
              </div>
              {person && (
                <p className="rank-person-line">
                  <PersonAvatar person={person} className="sm" />{" "}
                  <Link to={`/person/${person.id}`}>{person.name}</Link>
                  {country ? <span className="muted small"> · {country.flag} {country.name}</span> : null}
                </p>
              )}
              <p>{p.description}</p>
              <p className="muted small">
                {tr ? "Açıklanma" : "Announced"}: {p.announcedYear}
                {p.targetYear ? ` · ${tr ? "Hedef" : "Target"}: ${p.targetYear}` : ""}
                {p.plannedBudgetUSD ? ` · ${tr ? "Planlanan bütçe" : "Planned budget"}: ${formatCompactUSD(p.plannedBudgetUSD)}` : ""}
                {p.institution ? ` · ${p.institution}` : ""}
              </p>
              {p.evidenceNote && (
                <p className="note-box small">
                  <strong>{tr ? "Kanıt durumu: " : "Evidence: "}</strong>{p.evidenceNote}
                </p>
              )}
              {p.sourceIds.length > 0 && (
                <p className="muted small">
                  {tr ? "Kaynaklar: " : "Sources: "}
                  {p.sourceIds.map((sid) => {
                    const src = repo.sourceMap.get(sid);
                    return src ? (
                      <span key={sid} className="src-chip-sm">
                        <a href={src.url} target="_blank" rel="noopener noreferrer">{src.title} ↗</a>
                      </span>
                    ) : null;
                  })}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
