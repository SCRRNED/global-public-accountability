// Number / currency formatting helpers (Intl-based, no dependencies).

export function formatCompactUSD(n: number | null | undefined): string {
  if (n == null || !isFinite(n)) return "—";
  const abs = Math.abs(n);
  if (abs >= 1e12) return "$" + trim(n / 1e12) + "T";
  if (abs >= 1e9) return "$" + trim(n / 1e9) + "B";
  if (abs >= 1e6) return "$" + trim(n / 1e6) + "M";
  if (abs >= 1e3) return "$" + trim(n / 1e3) + "K";
  return "$" + Math.round(n).toLocaleString("en-US");
}

function trim(n: number): string {
  // 1 or 2 significant decimals, no trailing zeros
  const r = Math.abs(n) >= 100 ? n.toFixed(0) : Math.abs(n) >= 10 ? n.toFixed(1) : n.toFixed(2);
  return r.replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
}

export function formatUSD(n: number | null | undefined): string {
  if (n == null || !isFinite(n)) return "—";
  return "$" + Math.round(n).toLocaleString("en-US");
}

/** Format a local-currency amount using ISO currency codes. */
export function formatLocal(n: number | null | undefined, code: string): string {
  if (n == null || !isFinite(n)) return "—";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code, maximumFractionDigits: 0 }).format(n);
  } catch {
    return n.toLocaleString("en-US") + " " + code;
  }
}

export function formatNumber(n: number | null | undefined, digits = 0): string {
  if (n == null || !isFinite(n)) return "—";
  return n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function formatPercent(n: number | null | undefined, digits = 1): string {
  if (n == null || !isFinite(n)) return "—";
  return n.toFixed(digits) + "%";
}

/** Convert a USD amount to a local figure given local-per-USD (approx display). */
export function usdToLocal(usd: number, fxLocalPerUSD: number): number {
  return usd * fxLocalPerUSD;
}
