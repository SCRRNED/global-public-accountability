import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import type { Source } from "@/data/types";

const KIND_LABEL: Record<string, string> = {
  "official-budget": "Resmi bütçe",
  "audit-report": "Denetim raporu",
  "statistics-office": "İstatistik kurumu",
  parliament: "Parlamento",
  multilateral: "Çok taraflı kuruluş",
  procurement: "Satın alma / ihale",
  academic: "Akademik",
  opendata: "Açık veri",
};

export function SourceList({ ids, title }: { ids: string[]; title?: string }) {
  const { repo } = useRepo();
  const { t } = useI18n();
  if (!repo) return null;
  const sources = ids.map((id) => repo.sourceMap.get(id)).filter(Boolean) as Source[];
  if (sources.length === 0) return null;
  return (
    <div className="sourcelist">
      {title && <h4 className="section-sub">{title}</h4>}
      <ul>
        {sources.map((s) => (
          <li key={s.id}>
            <div className="source-card">
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="source-title">
                {s.title} <span className="ext">↗</span>
              </a>
              <div className="source-meta">
                <span className="tag">{s.publisher}</span>
                <span className="tag ghost">{KIND_LABEL[s.kind] ?? s.kind}</span>
                {s.published && <span className="muted">· {s.published}</span>}
                <span className={`badge badge-${s.verification} sm`}><span className="dot" /> {t("quality." + s.verification)}</span>
              </div>
              {s.note && <p className="muted small">{s.note}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
