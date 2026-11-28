import { Plugin, type Transaction } from "@quirekit/pm-state";
import { touches } from "./scope";
import type { Touched, ValidatorScope } from "./types";

/** Transaction meta the authority sets on each change it runs through the plugins: what the change touched. */
export const TOUCHED_META = "quirekit.collab.touched";

/**
 * Limits a server plugin to the changes that touch its scope (D9): for any
 * other change its filter admits and it appends nothing, so a plugin that
 * reads one feature's content costs nothing elsewhere. Transactions without
 * the authority's meta, such as an editor's own, run the plugin as before.
 *
 * @param plugin - Feature plugin.
 * @param scope - What a change must touch for the plugin to matter.
 * @returns Plugin with the same key, state and props.
 */
export function limitPluginToScope(plugin: Plugin, scope: ValidatorScope): Plugin {
  const spec = plugin.spec;
  const skips = (transaction: Transaction) => {
    const touched = transaction.getMeta(TOUCHED_META) as Touched | undefined;
    return touched !== undefined && !touches(scope, touched);
  };
  return new Plugin({
    ...spec,
    ...(spec.filterTransaction === undefined ? {} : { filterTransaction(transaction, state) { return skips(transaction) || spec.filterTransaction!.call(this, transaction, state); } }),
    ...(spec.appendTransaction === undefined ? {} : { appendTransaction(transactions, before, state) {
      return transactions.every(skips) ? null : spec.appendTransaction!.call(this, transactions, before, state);
    } })
  });
}
