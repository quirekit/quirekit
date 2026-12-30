import type { Link } from "./types";

/**
 * @param ids - Requested order, also the tie breaker for parallel branches and cycles.
 * @param links - Connections after removal and rebinding.
 * @returns Ordered layers. Without internal edges, arrange a single sequence.
 */
export function layers(ids: readonly string[], links: readonly Link[]): string[][] {
  if (!links.length) return ids.map((id) => [id]);
  const incoming = new Map(ids.map((id) => [id, 0])),
    rank = new Map(incoming);
  const outgoing = new Map(ids.map((id) => [id, new Set<string>()]));
  for (const { from, to } of links) {
    const targets = outgoing.get(from)!;
    if (!targets.has(to)) incoming.set(to, incoming.get(to)! + 1);
    targets.add(to);
  }
  // At most 100 nodes. Ignore dependencies back to a visited node without
  // reversing or deleting the actual connection on the board.
  const pending = new Set(ids);
  while (pending.size) {
    const id = [...pending].find((key) => !incoming.get(key)) ?? pending.values().next().value!;
    pending.delete(id);
    for (const to of outgoing.get(id)!)
      if (pending.has(to)) {
        rank.set(to, Math.max(rank.get(to)!, rank.get(id)! + 1));
        incoming.set(to, incoming.get(to)! - 1);
      }
  }
  const result: string[][] = [];
  for (const id of ids) (result[rank.get(id)!] ??= []).push(id);
  return result;
}
