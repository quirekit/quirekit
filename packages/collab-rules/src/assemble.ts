import type { CollabRule } from "@quirekit/collab-contract";
import { checkedObjects, rejectNewDiagnostics, repairNodes, validateNodes, type CheckedNodeObject, type RecordClassifier, type Reconciler, type Repairer, type RootStrategy, type Validator, type ValidatorScope } from "@quirekit/collab-linear";
import { collectQuireExtensionContributions, type QuireAnyExtension } from "@quirekit/core";
import { EDITOR_PLATFORM_PLUGINS, EDITOR_PLATFORM_ROOTS, EDITOR_PLATFORM_RULES_VERSION } from "./platform";
import { duplicateBlockIds, renewDuplicateBlockIds } from "./block-identity";
import type { AssembledRules } from "./types";

/**
 * Collects the collaboration rules every extension declares through
 * `addCollabRules()` and turns them into the authority's validators,
 * repairers and reconcilers, keeping declaration order. A feature owns its
 * rules; this only assembles them, beside the platform plugin roles.
 *
 * @param extensions - Resolved extensions of the room's editor.
 * @returns Assembled rules.
 */
export function assembleCollabRules(extensions: readonly QuireAnyExtension[]): AssembledRules {
  const validators: Validator[] = [], repairers: Repairer[] = [], reconcilers: Reconciler[] = [], classify: RecordClassifier[] = [];
  const reasons = new Set<string>(), versions: Record<string, string> = { editor: EDITOR_PLATFORM_RULES_VERSION };
  const plugins = new Map<string, { readonly role: "normalize" | "guard" | "client"; readonly scope?: ValidatorScope | undefined }>(
    EDITOR_PLATFORM_PLUGINS.map((declaration) => [declaration.key, { role: declaration.role }]));
  const keyed = new Map<string, Readonly<Record<string, string>>>();
  const roots = new Map<string, RootStrategy>(EDITOR_PLATFORM_ROOTS.map((declaration) => [declaration.attribute, declaration.strategy]));
  const checked: CheckedNodeObject[] = [];
  /** @param attribute - Document attribute. @param strategy - Declared strategy. */
  const declareRoot = (attribute: string, strategy: RootStrategy): void => {
    const existing = roots.get(attribute);
    if (existing !== undefined && existing !== strategy) throw new TypeError(`Document attribute "${attribute}" is declared both ${existing} and ${strategy}.`);
    roots.set(attribute, strategy);
  };
  for (const { extensionName, contribution } of collectQuireExtensionContributions<CollabRule>(extensions, "addCollabRules")) {
    switch (contribution.kind) {
      case "version":
        if (versions[extensionName] !== undefined && versions[extensionName] !== contribution.version) throw new TypeError(`Extension "${extensionName}" declares two collaboration rule versions.`);
        versions[extensionName] = contribution.version;
        break;
      case "diagnostics":
        validators.push(rejectNewDiagnostics(contribution.collect, contribution.scope, contribution.reasons));
        contribution.reasons.forEach((reason) => reasons.add(reason));
        break;
      case "node":
        if (contribution.validate !== undefined) validators.push(Object.assign(validateNodes(contribution.node, contribution.validate), { scope: contribution.scope, reasons: contribution.reasons }));
        if (contribution.repair !== undefined) repairers.push(repairNodes(contribution.node, contribution.repair));
        contribution.reasons?.forEach((reason) => reasons.add(reason));
        break;
      case "validator":
        validators.push(Object.assign(wrapValidator(contribution.validate), { scope: contribution.validate.scope, reasons: contribution.reasons }));
        contribution.reasons.forEach((reason) => reasons.add(reason));
        break;
      case "repairer": repairers.push(contribution.repair); break;
      case "reconciler":
        reconcilers.push(Object.assign(wrapReconciler(contribution.reconcile), { reasons: contribution.reasons }));
        contribution.reasons?.forEach((reason) => reasons.add(reason));
        break;
      case "record": classify.push(contribution.classify); break;
      case "keyed":
        if (keyed.has(contribution.attribute)) throw new TypeError(`Keyed arrays of "${contribution.attribute}" are declared twice.`);
        keyed.set(contribution.attribute, contribution.paths);
        declareRoot(contribution.attribute, "merge");
        break;
      case "root": declareRoot(contribution.attribute, contribution.strategy); break;
      case "checked": {
        const { kind: _kind, ...object } = contribution;
        checked.push(object);
        break;
      }
      case "server-plugin":
        if (plugins.has(contribution.key)) throw new TypeError(`Plugin "${contribution.key}" is declared twice.`);
        plugins.set(contribution.key, { role: contribution.role, ...(contribution.scope === undefined ? {} : { scope: contribution.scope }) });
        break;
    }
  }
  // Concurrent copies, undos and splits can repeat a block identity; the server keeps them unique.
  validators.push(rejectNewDiagnostics(duplicateBlockIds, { attrs: ["blockId"] }, ["duplicate"]));
  repairers.push(renewDuplicateBlockIds);
  reasons.add("duplicate");
  // Whole-block objects share one version check.
  if (checked.length > 0) validators.push(checkedObjects(checked));
  return { validators, repairers, reconcilers, classify, reasons: [...reasons].sort(), versions, plugins, keyed, roots };
}

/** @param validate - A feature's check. @returns A copy the assembly may annotate without touching the feature's function. */
function wrapValidator(validate: Validator): Validator {
  return (doc, before, context) => validate(doc, before, context);
}

/** @param reconcile - A feature's reconciler. @returns A copy the assembly may annotate. */
function wrapReconciler(reconcile: Reconciler): Reconciler {
  return (context) => reconcile(context);
}
