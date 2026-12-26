import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import { answerQuestion, type AssistantAnswer, type AssistantData } from "@/lib/assistant";
import { loadComplaints } from "@/lib/complaints";

interface Msg {
  role: "user" | "assistant";
  text: string;
  cites?: AssistantCiteLink[];
}
interface AssistantCiteLink {
  label: string;
  url: string;
}

export function AssistantScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [q, setQ] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);

  const data: AssistantData | null = useMemo(() => {
    if (!repo) return null;
    const years = [...repo.yearsByCountry.values()].flat();
    return {
      persons: repo.persons,
      countries: repo.countries,
      decisions: [...repo.decisionMap.values()],
      promises: repo.promises,
      years,
      terms: repo.terms,
      sources: repo.sources,
    };
  }, [repo]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo || !data) return <div className="state-box error">⚠ {error}</div>;

  const ask = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const localCount = loadComplaints().length;
    const ans: AssistantAnswer = answerQuestion(text, data, tr ? "tr" : "en", localCount);
    setMsgs((m) => [
      ...m,
      { role: "user", text },
      { role: "assistant", text: ans.text, cites: ans.cites as AssistantCiteLink[] },
    ]);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    ask(q);
    setQ("");
  };

  const chips = tr
    ? ["Geciken projeler", "Dönem karşılaştır", "Recep Tayyip Erdoğan'ın projeleri", "Türkiye ekonomisi", "Eksik veriler", "Marmaray aşımı"]
    : ["Delayed projects", "Compare terms", "Donald Trump projects", "United States economy", "Missing data", "HS2 overrun"];

  return (
    <div>
      <PageHeader back="/" title={t("assistant.title")} />
      <p className="lead">{tr ? "Bu asistan yalnızca uygulamanın veri tabanındaki belgeli kayıtlara göre cevap verir. Veri yoksa uydurmak yerine bunu açıkça söyler; her yanıtın altında kaynak bağlantıları bulunur." : "This assistant answers only from documented records in the app's dataset. When data is missing it says so instead of inventing, and every answer carries source links."}</p>

      <div className="filter-row" style={{ flexWrap: "wrap" }}>
        {chips.map((c) => (
          <button key={c} type="button" className="chip-btn" onClick={() => ask(c)}>{c}</button>
        ))}
      </div>

      <div className="chat-box card-block" aria-live="polite">
        {msgs.length === 0 && (
          <p className="muted">{tr ? "Bir kişinin adını, bir projeyi veya bir ülkeyi sorun. Örnek: \"Marmaray\", \"Dönem karşılaştır\", \"Türkiye ekonomisi\", \"Eksik veriler\"." : "Ask about a person, a project or a country. E.g. \"HS2\", \"Compare terms\", \"United States economy\", \"Missing data\"."}</p>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role}`}>
            <div className="chat-role">{m.role === "user" ? (tr ? "Siz" : "You") : (tr ? "Asistan" : "Assistant")}</div>
            <div className="chat-text" style={{ whiteSpace: "pre-wrap" }}>{m.text}</div>
            {m.cites && m.cites.length > 0 && (
              <div className="chat-cites muted small">
                {(tr ? "Kaynaklar: " : "Sources: ")}
                {m.cites.map((c, j) => (
                  <span key={j}>
                    {j > 0 ? " · " : ""}
                    <Link to={c.url}>{c.label} ↗</Link>
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={submit} className="hero-search inline" role="search">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? "Sorunuzu yazın…" : "Type your question…"} aria-label={tr ? "Soru" : "Question"} />
        <button type="submit" className="btn btn-primary">{tr ? "Sor" : "Ask"}</button>
      </form>

      <p className="note-box">🛡 {tr ? "Asistan bir yapay zekâ sohbeti değildir; kayıtlı veriler üzerinde çalışan deterministik bir sorgu aracıdır. Siyasi değerlendirme yapmaz, kişileri suçlu ilan etmez ve doğrulanmamış iddiaları gerçek gibi sunmaz." : "The assistant is not a generative chat AI; it is a deterministic query tool over recorded data. It makes no political judgments, accuses no one, and never presents unverified claims as fact."}</p>
    </div>
  );
}
