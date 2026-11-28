import type { AuthorityOptions, Compatibility, RecordClassifier, Reconciler, Repairer, RootStrategy, Validator, ValidatorScope } from "@quirekit/collab-linear";

/** The rules of a set of extensions, assembled for the authority. */
export interface AssembledRules {
  /** Validators in declaration order. */
  readonly validators: readonly Validator[];
  /** Repairers in declaration order. */
  readonly repairers: readonly Repairer[];
  /** Reconcilers in declaration order. */
  readonly reconcilers: readonly Reconciler[];
  /** Record classifiers. */
  readonly classify: readonly RecordClassifier[];
  /** Every reason code the rules declare. */
  readonly reasons: readonly string[];
  /** Synchronization rule version per declaring extension (R13). */
  readonly versions: Readonly<Record<string, string>>;
  /** Keyed array declarations per document attribute (proposal 5.6). */
  readonly keyed: ReadonlyMap<string, Readonly<Record<string, string>>>;
  /** Declared strategy per document attribute, keyed attributes included (proposal 5.6). */
  readonly roots: ReadonlyMap<string, RootStrategy>;
  /** Server role and scope per plugin key name (D9). */
  readonly plugins: ReadonlyMap<string, { readonly role: "normalize" | "guard" | "client"; readonly scope?: ValidatorScope | undefined }>;
}

/** What a host injects into a route C room. */
export interface CollabRuntime {
  /** Authority configuration: rules and the feature plugins. */
  readonly authority: AuthorityOptions;
  /** Compatibility list both the editors and the room present. */
  readonly compat: Compatibility;
  /** Reason codes the room may reject with, beside the kernel's. */
  readonly reasons: readonly string[];
  /** Feature classifiers for collaboration records. */
  readonly classify: readonly RecordClassifier[];
  /** Keys of plugins with filters or follow-up transactions that no feature declared yet; they run on the server as before. */
  readonly undeclaredPlugins: readonly string[];
  /** Document attributes no feature declares a strategy for; concurrent writes of them are refused as stale. */
  readonly undeclaredRoots: readonly string[];
}
