import type { Transform } from "@quirekit/pm";
import type { QuireTransactionPositionMap } from "./types";

/**
 * Starts mapping positions read from `tr.doc` now. A command extending a
 * transaction that already holds earlier changes reads positions from its
 * current document, so only the steps it adds afterwards may move them;
 * mapping them through the whole `tr.mapping` would shift them twice.
 *
 * @param tr - Transaction the command extends.
 * @returns Mapping through the steps added after this call.
 */
export function mapTransactionPositionsFromHere(tr: Transform): QuireTransactionPositionMap {
  const step = tr.steps.length;
  return (position, assoc = 1) => tr.mapping.slice(step).map(position, assoc);
}
