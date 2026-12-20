/** Normalized, disjoint input and output totals reported for one model call. */
export interface QuireAiTokenUsage {
  /** All input, including cache reads and writes. */
  readonly input: number;
  /** Input served from cache. */
  readonly cacheRead: number;
  /** Input written to cache, counted in the uncached part of input. */
  readonly cacheWrite: number;
  /** All generated tokens, including reasoning and tool arguments. */
  readonly output: number;
  /** Subset of output used for reasoning, when available. */
  readonly reasoning?: number | undefined;
}

/** One admitted model request, without conversation content, arguments or credentials. */
export interface QuireAiModelRequestUsage {
  /** One-based attempt for this step, including retries. */
  readonly attempt: number;
  /** Number of the parallel helper within the task, omitted for the main assistant. */
  readonly helper?: number | undefined;
  /** Internal context summarization, when applicable. */
  readonly summary?: boolean | undefined;
  /** What triggered the internal summary request, when available. */
  readonly summaryReason?: "manual" | "threshold" | "overflow" | undefined;
  /** Active input plus output before the oldest messages were replaced. */
  readonly contextBefore?: number | undefined;
  /** Estimated input size immediately after this summary was committed. */
  readonly contextAfterEstimate?: number | undefined;
  /** Number of original messages covered by the checkpoint. */
  readonly summarizedMessages?: number | undefined;
  /** Number of recent messages kept in full. */
  readonly retainedMessages?: number | undefined;
  /** Time through model settlement, excluding subsequent tools and user approvals. */
  readonly durationMs?: number | undefined;
  /** Only populated when a usage report was available. */
  readonly tokens?: QuireAiTokenUsage | undefined;
  /** Names of tools that actually started after this response, in execution order. */
  readonly tools: readonly string[];
  /** Tool calls that ended in error. */
  readonly toolFailures: number;
}
