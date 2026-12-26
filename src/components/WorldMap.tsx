import { Link } from "react-router-dom";
import type { Country } from "@/data/types";

/** Schematic world: country dots placed at approximate geographic positions
 *  (lon/lat -> x/y). Clickable; labelled. This is an index map, not a cartographic claim. */
const POS: Record<string, { x: number; y: number }> = {
  US: { x: 16, y: 30 },
  BR: { x: 33, y: 68 },
  GB: { x: 47.5, y: 22 },
  DE: { x: 49.5, y: 23.5 },
  RU: { x: 64, y: 18 },
  TR: { x: 55.5, y: 31 },
  JP: { x: 83, y: 32 },
  AR: { x: 28, y: 82 },
};

export function WorldMap({ countries }: { countries: Country[] }) {
  return (
    <div className="worldmap" role="navigation" aria-label="Dünya haritası — ülke seçin">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="worldmap-svg" aria-hidden>
        {/* stylised continent blobs (schematic) */}
        <g fill="var(--border-strong)" opacity="0.55">
          <path d="M4 18 L24 10 L30 20 L26 34 L18 44 L10 40 L4 28 Z" />
          <path d="M26 52 L38 50 L40 68 L34 88 L29 80 L27 62 Z" />
          <path d="M46 14 L58 10 L66 18 L62 30 L54 38 L46 30 Z" />
          <path d="M46 38 L60 38 L64 56 L58 74 L50 70 L46 52 Z" />
          <path d="M60 10 L88 8 L94 20 L88 36 L76 40 L68 28 L60 20 Z" />
          <path d="M76 44 L90 44 L92 58 L84 66 L77 56 Z" />
        </g>
      </svg>
      {countries.map((c) => {
        const p = POS[c.id];
        if (!p) return null;
        return (
          <Link key={c.id} to={`/country/${c.id}`} className="map-dot-wrap" style={{ left: p.x + "%", top: p.y + "%" }} title={c.name}>
            <span className="map-dot" aria-hidden />
            <span className="map-dot-label">{c.flag} {c.id}</span>
          </Link>
        );
      })}
    </div>
  );
}
