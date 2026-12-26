import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { search } from "@/data/repo";
import { PageHeader } from "@/components/Layout";
import { loadComplaints } from "@/lib/complaints";
import type { SearchHit } from "@/data/types";

const KIND_ICON: Record<string, string> = {
  country: "🌍",
  person: "👤",
  decision: "⚖",
  year: "📅",
  promise: "📜",
  institution: "🏛",
  contractor: "🏗",
  city: "📍",
  source: "📄",
  complaint: "⚠",
};

export function SearchScreen() {
  const { repo, loading, error } = useRepo();
  const { t } = useI18n();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const initial = params.get("q") ?? "";
  const [q, setQ] = useState(initial);

  const hits = useMemo<SearchHit[]>(() => {
    if (!repo || !q.trim()) return [];
    const base = search(repo, q.trim(), 120);
    const needle = q.trim().toLowerCase();
    const local: SearchHit[] = loadComplaints()
      .filter((c) => (c.title + " " + c.description).toLowerCase().includes(needle))
      .map((c) => ({
        kind: "complaint",
        id: c.id,
        title: c.title,
        subtitle: c.createdAt.slice(0, 10) + " · " + c.status,
        url: "/complaints?subject=" + encodeURIComponent(c.title),
        score: 50,
      }));
    return [...local, ...base];
  }, [repo, q]);
  const [kindFilter, setKindFilter] = useState("all");
  const presentKinds = useMemo(() => Array.from(new Set(hits.map((h) => h.kind))), [hits]);
  const shownHits = kindFilter === "all" ? hits.slice(0, 50) : hits.filter((h) => h.kind === kindFilter).slice(0, 50);

  // Keep input in sync when navigating from header / examples
  const [lastParam, setLastParam] = useState(initial);
  if (initial !== lastParam) {
    setLastParam(initial);
    setQ(initial);
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate("/search?q=" + encodeURIComponent(q.trim()));
  };

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  return (
    <div>
      <PageHeader title={t("search.title")} />
      <form className="hero-search inline" onSubmit={submit} role="search">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("nav.search")} aria-label={t("nav.search")} type="search" autoFocus />
        <button className="btn btn-primary" type="submit">{t("action.search")}</button>
      </form>

      {!q.trim() && <div className="state-box">{t("search.empty")}</div>}
      {q.trim() && hits.length === 0 && (
        <div className="state-box">
          {t("search.noResults", { q })}
          <div className="hero-examples" style={{ justifyContent: "center", marginTop: 12 }}>
            {["Türkiye", "2001", "havalimanı", "savaş", "Olimpiyat"].map((s) => (
              <button key={s} className="chip-btn" onClick={() => { setQ(s); navigate("/search?q=" + encodeURIComponent(s)); }}>{s}</button>
            ))}
          </div>
        </div>
      )}

      {hits.length > 0 && (
        <div className="filter-row" style={{ margin: "0.75rem 0", flexWrap: "wrap" }}>
          <button type="button" className={"chip-btn" + (kindFilter === "all" ? " active" : "")} onClick={() => setKindFilter("all")}>{t("home.allRegions") === "Tüm bölgeler" ? "Tümü" : "All"} ({hits.length})</button>
          {presentKinds.map((k) => (
            <button key={k} type="button" className={"chip-btn" + (kindFilter === k ? " active" : "")} onClick={() => setKindFilter(k)}>
              {KIND_ICON[k]} {t("kind." + k)} ({hits.filter((h) => h.kind === k).length})
            </button>
          ))}
        </div>
      )}

      <ul className="search-results">
        {shownHits.map((h) => (
          <li key={h.kind + h.id}>
            <Link to={h.url} className="search-hit">
              <span className="hit-icon" aria-hidden>{KIND_ICON[h.kind]}</span>
              <span className="hit-main">
                <span className="hit-title">{h.title}</span>
                <span className="muted small">{h.subtitle}</span>
              </span>
              <span className="tag ghost">{t("kind." + h.kind)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
