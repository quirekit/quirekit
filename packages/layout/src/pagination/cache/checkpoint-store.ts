import type {
  QuirePaginationCheckpointReusePlan,
  QuirePaginationCheckpointStore,
  QuirePaginationCheckpointStoreReadOptions,
  QuirePaginationCheckpointStoreWriteOptions,
  QuirePaginationPageRecord
} from "../checkpoint";
import { collectQuirePaginationPrefixRecords } from "./checkpoint-prefix";
import type { QuirePaginationCheckpointStoreCounters } from "./types";

/** Stored checkpoint stream for one geometry and pagination-policy key. */
interface QuirePaginationCheckpointStoreEntry {
  /** Geometry and pagination-policy key. */
  readonly geometryKey: string;
  /** Complete retained page stream. */
  readonly records: readonly QuirePaginationPageRecord[];
}

/**
 * Retains one previous renderer-neutral pagination checkpoint stream.
 *
 * The store validates only unchanged prefix pages. Downstream convergence is
 * owned by the page driver because it alone owns page progression and knows
 * when a newly produced boundary is authoritative.
 */
export class QuireRetainedPaginationCheckpointStore
implements QuirePaginationCheckpointStore {
  /** Last complete checkpoint stream. */
  private entry: QuirePaginationCheckpointStoreEntry | null = null;

  /** Successful prefix reuse count. */
  private prefixHits = 0;

  /** Prefix miss count. */
  private prefixMisses = 0;

  /** Total prefix pages reused. */
  private prefixPagesReused = 0;

  /** Successful convergence count. */
  private convergenceHits = 0;

  /** Failed convergence count. */
  private convergenceMisses = 0;

  /** Total suffix pages reused. */
  private suffixPagesReused = 0;

  /** Total boundaries whose retained suffix was verified. */
  private convergenceAttempts = 0;

  /** Total retained page records read while verifying suffixes. */
  private suffixPagesChecked = 0;

  /** Total pages recomputed by the page driver. */
  private pagesRecomputed = 0;

  /** Completed stream store count. */
  private stores = 0;

  /**
   * Reads the previous stream and validates the unchanged prefix.
   *
   * @param options - Current measured container, dirty range, and geometry key.
   * @returns Previous stream plus reusable prefix, or null when the stream is incompatible.
   */
  read(
    options: QuirePaginationCheckpointStoreReadOptions
  ): QuirePaginationCheckpointReusePlan | null {
    if (
      this.entry === null ||
      this.entry.geometryKey !== options.geometryKey
    ) {
      this.prefixMisses += 1;
      return null;
    }

    const prefix = collectQuirePaginationPrefixRecords(this.entry.records, options);

    const resume = prefix[prefix.length - 1]?.end ?? undefined;
    if (prefix.length === 0 || resume === undefined || resume === null) {
      this.prefixMisses += 1;
    } else {
      this.prefixHits += 1;
      this.prefixPagesReused += prefix.length;
    }

    return {
      prefix,
      ...(resume === undefined || resume === null ? {} : { resume }),
      previous: this.entry.records,
      firstAffectedPageIndex: resume?.pageIndex ?? 0
    };
  }

  /**
   * Commits one completed checkpoint stream.
   *
   * @param options - Current measured container, geometry key, and records.
   * @returns Nothing.
   */
  write(options: QuirePaginationCheckpointStoreWriteOptions): void {
    this.entry = {
      geometryKey: options.geometryKey,
      records: options.records
    };
    this.stores += 1;
    this.pagesRecomputed += options.recomputedPages;
    this.convergenceAttempts += options.convergenceWork?.attempts ?? 0;
    this.suffixPagesChecked += options.convergenceWork?.checked ?? 0;
    if (options.suffixPagesReused > 0) {
      this.convergenceHits += 1;
      this.suffixPagesReused += options.suffixPagesReused;
      return;
    }
    if (options.convergenceAttempted) {
      this.convergenceMisses += 1;
    }
  }

  /**
   * Returns observable checkpoint-store counters.
   *
   * @returns Current prefix, convergence, verification, suffix, and store counters.
   */
  snapshot(): QuirePaginationCheckpointStoreCounters {
    return {
      prefixHits: this.prefixHits,
      prefixMisses: this.prefixMisses,
      prefixPagesReused: this.prefixPagesReused,
      convergenceHits: this.convergenceHits,
      convergenceMisses: this.convergenceMisses,
      suffixPagesReused: this.suffixPagesReused,
      convergenceAttempts: this.convergenceAttempts,
      suffixPagesChecked: this.suffixPagesChecked,
      pagesRecomputed: this.pagesRecomputed,
      stores: this.stores
    };
  }

  /**
   * Drops the retained stream and resets counters.
   *
   * @returns Nothing.
   */
  clear(): void {
    this.entry = null;
    this.prefixHits = 0;
    this.prefixMisses = 0;
    this.prefixPagesReused = 0;
    this.convergenceHits = 0;
    this.convergenceMisses = 0;
    this.suffixPagesReused = 0;
    this.convergenceAttempts = 0;
    this.suffixPagesChecked = 0;
    this.pagesRecomputed = 0;
    this.stores = 0;
  }
}

/**
 * Creates an empty retained pagination checkpoint store.
 *
 * @returns Empty checkpoint store.
 */
export function createQuirePaginationCheckpointStore(): QuireRetainedPaginationCheckpointStore {
  return new QuireRetainedPaginationCheckpointStore();
}
