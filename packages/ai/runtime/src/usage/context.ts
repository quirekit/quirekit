/** Context a conversation may use before the person or the host chooses otherwise, in tokens. */
export const quireAiDefaultContextTokens = 400_000;

/** Output allowance taken from the usable context. A larger model limit must not empty a smaller working window. */
const outputAllowance = 32_768;

/** Capacity of a model and the part of it a conversation may use. */
export interface QuireAiContextCapacity {
  /** The model's context window in tokens. */
  readonly window: number;
  /** The model's output limit in tokens. */
  readonly maxOutput: number;
  /** Context the conversation may use, including one model output; the whole window when absent. */
  readonly usable?: number | undefined;
}

/** Automatic compaction boundary and what surrounds it. */
export interface QuireAiCompactionBoundary {
  /** Tokens in use above which the conversation is compacted. */
  readonly compactAt: number;
  /** Tokens left free at the model's own limit. */
  readonly headroom: number;
  /** Recent tokens kept word for word. */
  readonly keepRecent: number;
}

/**
 * Finds where a conversation is compacted. The agent and the panel both read it, so the shown boundary is the real one.
 * @param capacity - Model capacity and the usable part of it.
 * @returns Boundary scaled to the window; a usable context too small to hold recent messages falls back to the model limit.
 */
export function quireAiCompactionBoundary(capacity: QuireAiContextCapacity): QuireAiCompactionBoundary {
  const { window, maxOutput, usable } = capacity;
  const headroom = Math.min(16_384, Math.floor(window / 4));
  const keepRecent = Math.min(20_000, Math.floor(window / 3));
  const limit = window - headroom;
  const target = usable !== undefined && usable < window ? usable - Math.min(maxOutput, outputAllowance) : limit;
  return { compactAt: target > keepRecent + headroom ? Math.min(target, limit) : limit, headroom, keepRecent };
}
