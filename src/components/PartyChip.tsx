import { useRepo } from "@/data/RepoContext";
import type { Party } from "@/data/types";

export function PartyChip({ party }: { party?: Party }) {
  if (!party) return null;
  return (
    <span className="party-chip" style={{ borderColor: party.color, color: party.color }}>
      {party.abbreviation ?? party.name}
    </span>
  );
}

export function PartyChips({ ids }: { ids: string[] }) {
  const { repo } = useRepo();
  if (!repo) return null;
  return (
    <span className="party-row">
      {ids.map((id) => {
        const p = repo.partyMap.get(id);
        return <PartyChip key={id} party={p} />;
      })}
    </span>
  );
}
