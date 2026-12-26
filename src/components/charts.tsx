import { useId } from "react";

export interface BarDatum {
  label: string;
  value: number;
  color?: string;
  sub?: string;
}

/** Horizontal bar chart (responsive, SVG). Values can be negative. */
export function BarChart({ data, format, height = 22 }: { data: BarDatum[]; format: (n: number) => string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => Math.abs(d.value)));
  return (
    <div className="barchart">
      {data.map((d, i) => {
        const pct = (Math.abs(d.value) / max) * 100;
        return (
          <div className="barchart-row" key={i}>
            <div className="barchart-label" title={d.label}>{d.label}{d.sub ? <span className="muted"> · {d.sub}</span> : null}</div>
            <div className="barchart-track">
              <div
                className="barchart-bar"
                style={{ width: pct + "%", height, background: d.color ?? "var(--accent)" }}
              />
            </div>
            <div className="barchart-value">{format(d.value)}</div>
          </div>
        );
      })}
    </div>
  );
}

export interface LinePoint {
  x: number | string;
  y: number;
}

/** Simple line chart (responsive, SVG) with min/max axis. */
export function LineChart({
  points,
  height = 180,
  format = (n) => String(n),
  color = "var(--accent)",
  area = true,
}: {
  points: LinePoint[];
  height?: number;
  format?: (n: number) => string;
  color?: string;
  area?: boolean;
}) {
  const gid = useId().replace(/:/g, "");
  const W = 640;
  const H = height;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 22;
  if (points.length === 0) return <div className="muted">—</div>;
  const xs = points.map((p) => (typeof p.x === "number" ? p.x : 0));
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...points.map((p) => p.y));
  const maxY = Math.max(...points.map((p) => p.y));
  const spanY = maxY - minY || 1;
  const spanX = maxX - minX || 1;
  const sx = (x: number) => padL + ((x - minX) / spanX) * (W - padL - padR);
  const sy = (y: number) => padT + (1 - (y - minY) / spanY) * (H - padT - padB);

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${sx(typeof p.x === "number" ? p.x : 0).toFixed(1)} ${sy(p.y).toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${sx(maxX).toFixed(1)} ${H - padB} L ${sx(minX).toFixed(1)} ${H - padB} Z`;
  const last = points[points.length - 1];

  return (
    <svg className="linechart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="line chart">
      <defs>
        <linearGradient id={`grad-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {area && <path d={areaPath} fill={`url(#grad-${gid})`} />}
      <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <circle key={i} cx={sx(typeof p.x === "number" ? p.x : 0)} cy={sy(p.y)} r="2.5" fill={color} />
      ))}
      <text x={padL} y={H - 6} className="chart-axis">{String(points[0].x)}</text>
      <text x={W - padR} y={H - 6} textAnchor="end" className="chart-axis">{String(last.x)}</text>
      <text x={padL} y={padT - 1} className="chart-axis">{format(maxY)}</text>
    </svg>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

/** Donut chart (responsive, SVG). */
export function DonutChart({ segments, size = 180, format }: { segments: DonutSegment[]; size?: number; format?: (n: number) => string }) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = size / 2 - 14;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="donut-wrap">
      <svg className="donut" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label="composition">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth="14" />
        {segments.map((s, i) => {
          const frac = s.value / total;
          const dash = frac * circ;
          const el = (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="14"
              strokeDasharray={`${dash} ${circ - dash}`}
              strokeDashoffset={-acc * circ}
              transform={`rotate(-90 ${cx} ${cy})`}
            />
          );
          acc += frac;
          return el;
        })}
        <text x={cx} y={cy - 4} textAnchor="middle" className="donut-center">{format ? format(total) : total.toFixed(0)}</text>
        <text x={cx} y={cy + 14} textAnchor="middle" className="donut-sub">toplam</text>
      </svg>
      <ul className="legend">
        {segments.map((s, i) => (
          <li key={i}><span className="swatch" style={{ background: s.color }} /> {s.label} <span className="muted">({Math.round((s.value / total) * 100)}%)</span></li>
        ))}
      </ul>
    </div>
  );
}
