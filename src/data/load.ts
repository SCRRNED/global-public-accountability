import type { Dataset } from "./types";

let cache: Dataset | null = null;
let inflight: Promise<Dataset> | null = null;

/** Loads the static dataset once (cached). Works from any static host. */
export async function loadDataset(): Promise<Dataset> {
  if (cache) return cache;
  if (inflight) return inflight;
  inflight = fetch(import.meta.env.BASE_URL + "data/dataset.json")
    .then((r) => {
      if (!r.ok) throw new Error("Failed to load dataset.json (" + r.status + ")");
      return r.json() as Promise<Dataset>;
    })
    .then((d) => {
      cache = d;
      return d;
    });
  return inflight;
}
