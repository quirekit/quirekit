/** A writable block, also retained for sparse input, errors and missing results. */
export interface SparseBlock {
  /** Full-width row-major positions. */
  readonly keys: Float64Array;
  /** Numbers, string references or booleans according to the parallel kind array. */
  readonly values: Float64Array;
  /** Cell type, including errors and formulas with missing caches. */
  readonly kinds: Uint8Array;
  /** Local number format index for every position. */
  readonly formats: Uint16Array;
}

/** Exact stored values, with optional type tags and a side table for non-integer numbers. */
export interface PackedValues {
  /** Integers, string or double offsets, or the original full-width values. */
  readonly values: Int32Array | Float64Array;
  /** Two bits per position, omitted for homogeneous numeric storage. */
  readonly tags: Uint8Array | undefined;
  /** Full precision exceptions to integer storage, including negative zero. */
  readonly doubles: Float64Array | undefined;
}

/** A finished block with consecutive positions represented by runs. */
export interface PackedBlock extends PackedValues {
  /** First local index of every consecutive run. */
  readonly offsets: Uint16Array;
  /** Original row-major address minus the local index at each run start. */
  readonly bases: Float64Array;
  /** First number format, shared by the block when the vector is omitted. */
  readonly format: number;
  /** Per-position overrides when the cells have different number formats. */
  readonly formats: Uint8Array | Uint16Array | undefined;
  /** Combined retained typed array size. */
  readonly bytes: number;
}
