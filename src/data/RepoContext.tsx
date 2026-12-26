import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Repo } from "./repo";
import { getRepo } from "./repo";

interface RepoCtx {
  repo: Repo | null;
  loading: boolean;
  error: string | null;
}
const Ctx = createContext<RepoCtx>({ repo: null, loading: true, error: null });

export function RepoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RepoCtx>({ repo: null, loading: true, error: null });

  useEffect(() => {
    let alive = true;
    getRepo()
      .then((repo) => alive && setState({ repo, loading: false, error: null }))
      .catch((e) => alive && setState({ repo: null, loading: false, error: String(e?.message ?? e) }));
    return () => {
      alive = false;
    };
  }, []);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export function useRepo() {
  return useContext(Ctx);
}
