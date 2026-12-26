import { useState } from "react";
import { useI18n } from "@/i18n";
import { GITHUB_REPO } from "@/lib/links";

/** Native share when available, fallback copy-link. Link opens in the app/web. */
export function ShareButtons({ title }: { title: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const url = typeof window !== "undefined" ? window.location.href : "";
  const doShare = async () => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      try { await nav.share({ title, url }); return; } catch { /* user cancelled */ }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  const xUrl = "https://twitter.com/intent/tweet?text=" + encodeURIComponent(title) + "&url=" + encodeURIComponent(url);
  const mailUrl = "mailto:?subject=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(url);

  return (
    <div className="share-row">
      <button className="btn btn-ghost btn-sm" onClick={doShare}>{t("action.share")}</button>
      <a className="btn btn-ghost btn-sm" href={xUrl} target="_blank" rel="noopener noreferrer">X ↗</a>
      <a className="btn btn-ghost btn-sm" href={"https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url)} target="_blank" rel="noopener noreferrer">Facebook ↗</a>
      <a className="btn btn-ghost btn-sm" href={mailUrl}>{t("accountability.share")}</a>
      {copied && <span className="muted small">✓</span>}
    </div>
  );
}

/** Builds a pre-filled GitHub issue (no backend, no account data collected here). */
export function githubIssueUrl(kind: string, subject: string, details: string) {
  const title = encodeURIComponent(`[${kind}] ${subject}`);
  const body = encodeURIComponent(details + "\n\n— Submitted via Global Public Accountability\n" + (typeof window !== "undefined" ? window.location.href : ""));
  return `${GITHUB_REPO}/issues/new?title=${title}&body=${body}`;
}
