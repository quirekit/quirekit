import { LINEAR_COMPATIBILITY, declareKeyed, declareRootStrategy, limitPluginToScope, schemaFingerprint, undeclaredRootAttributes } from "@quirekit/collab-linear";
import type { Plugin } from "@quirekit/pm";
import { setQuireTransactionOrigin, type QuireEditor } from "@quirekit/core";
import { assembleCollabRules } from "./assemble";
import type { AssembledRules, CollabRuntime } from "./types";

/**
 * The route C runtime of an editor configuration: the rules its features
 * declare, its feature plugins, and the compatibility list built
 * from the kernel's versions, each feature's rule version and the schema.
 * Server and editors build it from the same extensions, so their lists match
 * exactly when their rules do.
 *
 * @param editor - An editor with the room's extensions, typically headless on the server.
 * @returns Runtime for `LinearRoom.open` and `LinearSession`.
 */
export function createCollabRuntime(editor: QuireEditor): CollabRuntime {
  const rules = assembleCollabRules(editor.extensionManager.extensions);
  // Editors and the server build this runtime from the same extensions, so both declare the same keyed arrays.
  for (const [attribute, paths] of rules.keyed) declareKeyed(editor.schema, attribute, paths);
  for (const [attribute, strategy] of rules.roots) declareRootStrategy(editor.schema, attribute, strategy);
  const { plugins, undeclared } = serverPlugins(editor.state.pm.plugins, rules.plugins);
  return {
    // The server applies accepted changes as collaboration, as editors do, so tracked changes and similar plugins leave them alone.
    authority: { validators: rules.validators, repairers: rules.repairers, reconcilers: rules.reconcilers, plugins, mark: (transaction) => setQuireTransactionOrigin(transaction, "collaboration") },
    undeclaredPlugins: undeclared,
    undeclaredRoots: undeclaredRootAttributes(editor.schema),
    compat: { ...LINEAR_COMPATIBILITY, plugins: rules.versions, schema: schemaFingerprint(editor.schema) },
    reasons: rules.reasons,
    classify: rules.classify
  };
}

/**
 * The plugins the server runs (D9): client-only plugins are left out, plugins
 * with a declared scope run only for changes that touch it, and plugins no
 * feature declared yet run as before and are listed for declaration.
 *
 * @param all - The room editor's plugins.
 * @param declared - Declarations by key name.
 * @returns Server plugins and the undeclared ones that filter or append.
 */
function serverPlugins(all: readonly Plugin[], declared: AssembledRules["plugins"]): { readonly plugins: Plugin[]; readonly undeclared: string[] } {
  const plugins: Plugin[] = [], undeclared: string[] = [];
  for (const plugin of all) {
    const name = keyName(plugin), declaration = name === null ? undefined : declared.get(name);
    if (declaration?.role === "client") continue;
    if (declaration === undefined && (plugin.spec.filterTransaction !== undefined || plugin.spec.appendTransaction !== undefined)) undeclared.push((plugin as unknown as { key: string }).key);
    plugins.push(declaration?.scope === undefined ? plugin : limitPluginToScope(plugin, declaration.scope));
  }
  return { plugins, undeclared };
}

/** @param plugin - Plugin. @returns The name of its key (`name$` or `name$n`), or null for an anonymous plugin. */
function keyName(plugin: Plugin): string | null {
  const key = (plugin as unknown as { key: string }).key;
  const match = /^(.+?)\$\d*$/u.exec(key);
  return match === null || match[1] === "plugin" ? null : match[1]!;
}
