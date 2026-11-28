/** Recursive options patch; arrays and functions replace instead of merging. */
export type PartialOptions<T> = { [K in keyof T]?: T[K] extends readonly unknown[] | ((...args: never[]) => unknown)
  ? T[K] : T[K] extends object ? PartialOptions<T[K]> : T[K] };

/** Immutable declaration layers shared by independent editor adapters. */
export interface DefinitionLayer {
  /** Explicit hook and scalar overrides. */
  readonly config: Readonly<Record<string, unknown>>;
  /** Configuration patch, distinct from an addOptions override. */
  readonly options?: unknown;
  /** Earlier definition; never modified. */
  readonly parent?: DefinitionLayer;
}
