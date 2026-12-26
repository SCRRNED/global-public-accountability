import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import {
  COMPLAINT_CATEGORIES,
  categoryLabel,
  complaintStats,
  complaintToPetitionText,
  findSimilar,
  loadComplaints,
  newComplaintId,
  redactPII,
  saveComplaints,
  validateComplaintInput,
  withHistory,
  type Complaint,
  type ComplaintStatus,
} from "@/lib/complaints";

export function ComplaintsScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [params] = useSearchParams();
  const [list, setList] = useState<Complaint[]>(() => loadComplaints());
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("infrastructure");
  const [actorName, setActorName] = useState("");
  const [institution, setInstitution] = useState("");
  const [projectId, setProjectId] = useState("");
  const [city, setCity] = useState("");
  const [countryId, setCountryId] = useState("TR");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [similar, setSimilar] = useState<{ complaint: Complaint; score: number }[]>([]);
  const [responseDraft, setResponseDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    const pid = params.get("person");
    if (pid && repo) {
      const p = repo.personMap.get(pid);
      if (p) {
        setActorName(p.name);
        setCountryId(p.countryId);
      }
    }
    const subject = params.get("subject");
    if (subject) setTitle(subject.slice(0, 140));
    const proj = params.get("project");
    if (proj && repo?.decisionMap.has(proj)) setProjectId(proj);
  }, [params, repo]);

  useEffect(() => {
    saveComplaints(list);
  }, [list]);

  const stats = useMemo(() => complaintStats(list), [list]);
  const decisions = useMemo(() => (repo ? [...repo.decisionMap.values()].sort((a, b) => b.year - a.year) : []), [repo]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  const resolvePerson = (name: string) => {
    const n = name.trim().toLowerCase();
    if (!n) return undefined;
    return repo.persons.find((p) => p.name.toLowerCase() === n) ?? repo.persons.find((p) => p.name.toLowerCase().includes(n));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateComplaintInput({ title, description, category });
    setErrors(errs);
    if (errs.length) return;
    const person = resolvePerson(actorName);
    const now = new Date().toISOString();
    const c: Complaint = {
      id: newComplaintId(),
      title: redactPII(title.trim()),
      description: redactPII(description.trim()),
      category,
      personId: person?.id,
      personName: person?.name ?? (actorName.trim() || undefined),
      institution: institution.trim() || undefined,
      projectId: projectId || undefined,
      city: city.trim() || undefined,
      countryId,
      evidenceUrl: evidenceUrl.trim() || undefined,
      attachments: [
        ...(photoUrl.trim() ? [{ type: "photo" as const, url: photoUrl.trim() }] : []),
        ...(videoUrl.trim() ? [{ type: "video" as const, url: videoUrl.trim() }] : []),
        ...(evidenceUrl.trim() ? [{ type: "link" as const, url: evidenceUrl.trim() }] : []),
      ],
      status: "open",
      supports: 0,
      following: true,
      createdAt: now,
      updatedAt: now,
      history: [{ at: now, note: tr ? "Kayıt oluşturuldu" : "Record created" }],
    };
    setSimilar(findSimilar(list, c.title, c.description));
    setList([c, ...list]);
    setTitle("");
    setDescription("");
    setEvidenceUrl("");
    setPhotoUrl("");
    setVideoUrl("");
  };

  /** Patch a complaint; a note (when given) is appended to its history. */
  const update = (id: string, patch: Partial<Complaint>, note?: string) =>
    setList(
      list.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...patch, updatedAt: new Date().toISOString() };
        return note ? withHistory(next, note) : next;
      }),
    );

  const downloadPetition = (c: Complaint) => {
    const blob = new Blob([complaintToPetitionText(c, lang)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sikayet-${c.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyPetition = async (c: Complaint) => {
    try {
      await navigator.clipboard.writeText(complaintToPetitionText(c, lang));
    } catch {
      /* clipboard unavailable */
    }
  };

  const L = (t1: string, e1: string) => (tr ? t1 : e1);

  return (
    <div>
      <PageHeader back="/" title={t("complaints.title")} />
      <p className="lead">{tr ? "Kamu hizmetleri, projeler ve yetkililer hakkındaki şikâyetlerinizi yapılandırılmış şekilde kaydedin. Kayıtlar yalnızca bu cihazda saklanır; telefon ve e-posta gibi kişisel bilgiler otomatik gizlenir. Resmi başvuru için metni indirip kurumun resmi kanalından gönderin (Türkiye için CİMER: cimer.gov.tr)." : "Record complaints about public services, projects and officials in a structured way. Records stay on this device only; personal data such as phone/e-mail is masked automatically. For an official submission, download the text and send it through the institution's official channel."}</p>

      <div className="hero-stats rank-stats">
        <div><strong>{stats.total}</strong><span>{tr ? "şikâyetiniz" : "your complaints"}</span></div>
        <div><strong>{stats.open}</strong><span>{tr ? "yanıt bekliyor" : "awaiting reply"}</span></div>
        <div><strong>{stats.responded}</strong><span>{tr ? "yanıtlanan" : "responded"}</span></div>
        <div><strong>{stats.resolved}</strong><span>{tr ? "çözüldü" : "resolved"}</span></div>
      </div>

      <section className="card-block">
        <h2>{tr ? "Yeni şikâyet oluştur" : "New complaint"}</h2>
        <form onSubmit={submit} className="stack-form">
          <label>
            {tr ? "Başlık" : "Title"}
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={tr ? "Örn. Kaldırım işgali ve yaya güvenliği" : "E.g. Pavement obstruction and pedestrian safety"} />
          </label>
          <label>
            {tr ? "Kategori" : "Category"}
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{tr ? c.tr : c.en}</option>
              ))}
            </select>
          </label>
          <label>
            {tr ? "İlgili kişi (siyasetçi/yönetici)" : "Related person (politician/official)"}
            <input value={actorName} onChange={(e) => setActorName(e.target.value)} list="gpa-persons" placeholder={tr ? "Kişi adı yazmaya başlayın" : "Start typing a name"} />
            <datalist id="gpa-persons">
              {repo.persons.slice(0, 4000).map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
          </label>
          <label>
            {tr ? "İlgili kurum" : "Related institution"}
            <input value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder={tr ? "Örn. İstanbul Büyükşehir Belediyesi" : "E.g. Ministry of Transport"} />
          </label>
          <label>
            {tr ? "İlgili proje (varsa)" : "Related project (optional)"}
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">{tr ? "— Yok —" : "— None —"}</option>
              {decisions.map((d) => (
                <option key={d.id} value={d.id}>{d.title} ({d.year})</option>
              ))}
            </select>
          </label>
          <div className="form-row">
            <label>
              {tr ? "Şehir" : "City"}
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder={tr ? "Örn. Ankara" : "E.g. Ankara"} />
            </label>
            <label>
              {tr ? "Ülke" : "Country"}
              <select value={countryId} onChange={(e) => setCountryId(e.target.value)}>
                {repo.countries.map((c) => (
                  <option key={c.id} value={c.id}>{c.flag} {c.name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="form-row">
            <label>
              {tr ? "Fotoğraf bağlantısı (varsa)" : "Photo link (optional)"}
              <input type="url" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder="https://…" />
            </label>
            <label>
              {tr ? "Video bağlantısı (varsa)" : "Video link (optional)"}
              <input type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://…" />
            </label>
          </div>
          <label>
            {tr ? "Belge / kanıt bağlantısı (varsa)" : "Document / evidence link (optional)"}
            <input type="url" value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} placeholder="https://…" />
          </label>
          <label>
            {tr ? "Açıklama" : "Description"}
            <textarea required rows={5} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={tr ? "Sorunu; tarih, yer ve varsa kanıt bağlantısıyla açıklayın." : "Describe the problem with date, place and evidence links if any."} />
          </label>
          {errors.length > 0 && (
            <p className="error-text">
              {tr ? "Lütfen işaretli alanları düzeltin: başlık en az 5, açıklama en az 20 karakter olmalı." : "Please fix the highlighted fields: title at least 5 and description at least 20 characters."}
            </p>
          )}
          <button type="submit" className="btn btn-primary">{tr ? "Şikâyeti kaydet" : "Save complaint"}</button>
        </form>
        {similar.length > 0 && (
          <div className="note-box">
            <strong>{tr ? "Benzer şikâyetler bulundu — birleştirme önerisi:" : "Similar complaints found — merge suggestion:"}</strong>
            <ul>
              {similar.map((s) => (
                <li key={s.complaint.id}>{s.complaint.title} ({Math.round(s.score * 100)}%)</li>
              ))}
            </ul>
            <p className="muted small">{tr ? "Aynı sorun için tek şikâyeti destekleyerek (👍) takip etmeniz önerilir." : "For the same issue, consider supporting a single complaint (👍) instead of duplicates."}</p>
          </div>
        )}
      </section>

      <section>
        <h2>{tr ? "Şikâyetlerim" : "My complaints"} ({list.length})</h2>
        {list.length === 0 && <p className="muted">{tr ? "Henüz kayıtlı şikâyet yok." : "No saved complaints yet."}</p>}
        <div className="complaint-list">
          {list.map((c) => (
            <article key={c.id} className="card-block complaint-card">
              <div className="complaint-head">
                <strong>{c.title}</strong>
                <span className={`badge badge-complaint-${c.status}`}>{c.status === "open" ? L("Yanıt bekliyor", "Awaiting reply") : c.status === "responded" ? L("Yanıtlandı", "Responded") : L("Çözüldü", "Resolved")}</span>
              </div>
              <p className="muted small">
                {categoryLabel(c.category, lang)}
                {c.personName ? ` · ${c.personId ? <Link to={`/person/${c.personId}`}>{c.personName}</Link> : c.personName}` : ""}
                {c.institution ? ` · ${c.institution}` : ""}
                {c.projectId && repo.decisionMap.get(c.projectId) ? (
                  <> · <Link to={`/decision/${c.projectId}`}>{repo.decisionMap.get(c.projectId)!.title}</Link></>
                ) : ""}
                {c.city ? ` · ${c.city}` : ""}
                {` · ${c.createdAt.slice(0, 10)}`}
              </p>
              <p className="complaint-desc">{c.description}</p>
              {(c.attachments ?? []).length > 0 && (
                <p className="muted small">
                  {tr ? "Kanıtlar: " : "Evidence: "}
                  {(c.attachments ?? []).map((a) => (
                    <a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer" className="src-chip-sm">
                      {a.type === "photo" ? "📷" : a.type === "video" ? "🎬" : a.type === "document" ? "📄" : "🔗"} {a.url.slice(0, 40)} ↗
                    </a>
                  ))}
                </p>
              )}
              {c.officialResponse && (
                <div className="note-box">
                  <strong>{tr ? "Resmi yanıt:" : "Official response:"}</strong>
                  {c.responseDate && <span className="muted small"> · {c.responseDate.slice(0, 10)}</span>}
                  <p>{c.officialResponse}</p>
                </div>
              )}
              {(c.history ?? []).length > 0 && (
                <details className="complaint-history">
                  <summary className="muted small">{tr ? "Güncelleme geçmişi" : "Update history"} ({(c.history ?? []).length})</summary>
                  <ul className="plain-list">
                    {(c.history ?? []).slice().reverse().map((h, idx) => (
                      <li key={idx} className="small">{h.at.slice(0, 16).replace("T", " ")} — {h.note}</li>
                    ))}
                  </ul>
                </details>
              )}
              <div className="filter-row complaint-actions">
                <button type="button" className="chip-btn" onClick={() => update(c.id, { supports: c.supports + 1 })}>👍 {c.supports}</button>
                <button type="button" className={"chip-btn" + (c.following ? " active" : "")} onClick={() => update(c.id, { following: !c.following })}>{c.following ? "🔔 " + (tr ? "Takipte" : "Following") : "🔕 " + (tr ? "Takip et" : "Follow")}</button>
                <label className="muted small">
                  {tr ? "Durum" : "Status"}{" "}
                  <select value={c.status} onChange={(e) => update(c.id, { status: e.target.value as ComplaintStatus }, tr ? "Durum değişti: " + e.target.value : "Status changed: " + e.target.value)}>
                    <option value="open">{tr ? "Yanıt bekliyor" : "Awaiting reply"}</option>
                    <option value="responded">{tr ? "Yanıtlandı" : "Responded"}</option>
                    <option value="resolved">{tr ? "Çözüldü" : "Resolved"}</option>
                  </select>
                </label>
                <button type="button" className="chip-btn" onClick={() => downloadPetition(c)}>⬇ {tr ? "Başvuru metni" : "Petition text"}</button>
                <button type="button" className="chip-btn" onClick={() => copyPetition(c)}>{tr ? "Kopyala" : "Copy"}</button>
                <button type="button" className="chip-btn danger" onClick={() => setList(list.filter((x) => x.id !== c.id))}>{tr ? "Sil" : "Delete"}</button>
              </div>
              <label className="muted small complaint-response-label">
                {tr ? "Resmi yanıt ekle (kurumdan geldiyse yapıştırın):" : "Add official response (paste if received):"}
                <span className="complaint-response-row">
                  <input
                    value={responseDraft[c.id] ?? ""}
                    onChange={(e) => setResponseDraft({ ...responseDraft, [c.id]: e.target.value })}
                    placeholder={tr ? "Resmi yanıt metni…" : "Official response text…"}
                  />
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() => {
                      const txt = (responseDraft[c.id] ?? "").trim();
                      if (txt) {
                        const at = new Date().toISOString();
                        update(c.id, { officialResponse: redactPII(txt), status: "responded", responseDate: at }, tr ? "Resmi yanıt kaydedildi" : "Official response recorded");
                      }
                    }}
                  >
                    {tr ? "Kaydet" : "Save"}
                  </button>
                </span>
              </label>
              <label className="muted small complaint-response-label">
                {tr ? "Takip notu ekle (güncelleme geçmişine yazılır):" : "Add a follow-up note (appended to history):"}
                <span className="complaint-response-row">
                  <input
                    value={noteDraft[c.id] ?? ""}
                    onChange={(e) => setNoteDraft({ ...noteDraft, [c.id]: e.target.value })}
                    placeholder={tr ? "Örn. kuruma 12.03'te yeniden başvurdum" : "E.g. resubmitted to the institution on 12 Mar"}
                  />
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() => {
                      const txt = (noteDraft[c.id] ?? "").trim();
                      if (txt) {
                        update(c.id, {}, txt);
                        setNoteDraft({ ...noteDraft, [c.id]: "" });
                      }
                    }}
                  >
                    {tr ? "Ekle" : "Add"}
                  </button>
                </span>
              </label>
              <p className="muted small">ID: {c.id} · {L("son güncelleme", "updated")} {c.updatedAt.slice(0, 10)}</p>
            </article>
          ))}
        </div>
      </section>

      <p className="note-box">
        🛡 {tr
          ? "Şikâyetler yalnızca bu cihazda saklanır ve hiçbir yere otomatik gönderilmez. Doğrulanmamış iddialar platformda kesin bilgi gibi sunulmaz; resmi cevap hakkı saklıdır. Hakaret, tehdit ve kişisel veri içeren içerikler lütfen eklemeyin."
          : "Complaints are stored only on this device and never sent automatically. Unverified claims are never presented as established fact; the right of reply is preserved. Please do not add insults, threats or personal data."}
      </p>
    </div>
  );
}
