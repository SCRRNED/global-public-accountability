import { useI18n } from "@/i18n";
import type { DataQuality } from "@/data/types";

export function QualityBadge({ quality, className = "" }: { quality: DataQuality; className?: string }) {
  const { t } = useI18n();
  const label = t("quality." + quality);
  return (
    <span className={`badge badge-${quality} ${className}`} title={quality}>
      <span className="dot" /> {label}
    </span>
  );
}
