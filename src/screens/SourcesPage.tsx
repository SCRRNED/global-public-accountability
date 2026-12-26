import { useMemo, useState } from "react";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import { QualityBadge } from "@/components/QualityBadge";

const KIND_LABEL: Record<string, string> = {
  "official-budget": "Resmi bütçe", "audit-report": "Denetim raporu", "statistics-office": "İstatistik kurumu",
  parliament: "Parlamento", multilateral: "Çok taraflı kuruluş", procurement: "Satın alma / ihale", academic: "Akademik", opendata: "Açık veri",
};

export function SourcesScreen() {
  const { repo, loading, error } = useRepo();
  const { t } = useI18n();
  const [kind, setKind] = useState("all");
  const [q, setQ] = useState("");

  const kinds = useMemo(() => (repo ? Array.from(new Set(repo.sources.map((s) => s.kind))) : []), [repo]);
  const list = useMemo(() => {
    if (!repo) return [];
    return repo.sources.filter(
      (s) =>
        (kind === "all" || s.kind === kind) &&
        (!q.trim() || (s.title + " " + s.publisher).toLowerCase().includes(q.trim().toLowerCase()))
    );
  }, [repo, kind, q]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  return (
    <div>
      <PageHeader title={t("sources.title")} sub={t("sources.intro")} />
      <div className="filter-row wrap-gap">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="World Bank, Sayıştay…" aria-label="Kaynakları filtrele" style={{ maxWidth: 320 }} />
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kaynak türü">
          <option value="all">{t("sources.kind")}: Tümü</option>
          {kinds.map((k) => <option key={k} value={k}>{KIND_LABEL[k] ?? k}</option>)}
        </select>
        <span className="muted small">{list.length} / {repo.sources.length}</span>
      </div>
      <div className="sources-grid">
        {list.map((s) => (
          <div key={s.id} className="card source-page-card">
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="source-title">{s.title} ↗</a>
            <div className="source-meta">
              <span className="tag">{s.publisher}</span>
              <span className="tag ghost">{KIND_LABEL[s.kind] ?? s.kind}</span>
              <QualityBadge quality={s.verification} />
              {s.published && <span className="muted small">· {s.published}</span>}
            </div>
            {s.note && <p className="muted small">{s.note}</p>}
          </div>
        ))}
      </div>
      <p className="note-box">ℹ {t("about.dataHonestyText")}</p>
    </div>
  );
}
