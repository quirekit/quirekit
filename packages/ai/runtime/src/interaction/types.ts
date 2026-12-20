/** A missing decision for one in-flight task. Omitted options request free text. */
export interface QuireAiQuestion {
  /** Prompt shown to the person. */
  readonly title: string;
  /** Short, unique choices. A custom answer is always allowed. */
  readonly options?: readonly string[] | undefined;
  /** Whether choices may be combined. */
  readonly multiple?: boolean | undefined;
}

/** One visible step from a plan or a real helper run. */
export interface QuireAiTaskStep {
  /** Bounded result or failure summary for this helper. */
  readonly detail?: string | undefined;
  /** Helper wall time in milliseconds. */
  readonly ms?: number | undefined;
  /** Output tokens from the helper. */
  readonly output?: number | undefined;
  /** The user explicitly stopped this helper. */
  readonly cancelled?: boolean | undefined;
  /** User-facing description of the work. */
  readonly label: string;
  /** Status reported by the agent or the helper runner. */
  readonly state: "pending" | "running" | "done" | "failed";
}

/** Turn-local interaction port. No editor mutation authority travels with it. */
export interface QuireAiSessionActions {
  /** Register a live helper without persisting its cancellation handle.
   * @param group - Progress group.
   * @param index - Position within this group.
   * @param cancel - Stops only this helper.
   * @returns Unregister callback.
   */
  bindHelper?(group: string, index: number, cancel: () => void): () => void;
  /** Wait for ordered answers in the same request.
   * @param questions - One batch of user decisions.
   * @param signal - Cancellation of this invocation.
   * @returns Actual answers, in question order.
   */
  askUser(questions: readonly QuireAiQuestion[], signal: AbortSignal): Promise<readonly (readonly string[])[]>;
  /** Update a single card in place.
   * @param group - Plan or unique set of parallel helpers.
   * @param steps - Current ordered steps.
   */
  progress(group: string, steps: readonly QuireAiTaskStep[]): void;
}

/** Local search parameters. Results refer to one-based section and line positions. */
export interface QuireAiReferenceSearch {
  /** Words or a short phrase. */
  readonly query: string;
  /** Optional file number. */
  readonly file?: number;
  /** Maximum excerpts, up to twenty. */
  readonly limit?: number;
  /** One-based position in ranked matches. */
  readonly from?: number;
}

/** Per-request, read-only view of available chat references. */
export interface QuireAiReferenceLibrary {
  /** @returns Compact file numbers, available parts and verified coverage. */
  list(): string;
  /** @param query - One or several sections. @returns Text and continuation positions. */
  read(query: QuireAiReferenceQuery): string;
  /** @param query - Phrase or keywords. @param signal - Tool lifetime. @returns Scored excerpts with source positions. */
  search(query: QuireAiReferenceSearch, signal: AbortSignal): Promise<string>;
  /** @param query - A1 range in a specific worksheet. @returns Local numeric statistics. */
  analyze?(query: Pick<QuireAiReferenceQuery, "file" | "part" | "range">): string;
}

/** Bounded read against one reference available to the turn. */
export interface QuireAiReferenceQuery {
  /** One-based file position in the submitted list. */
  readonly file: number;
  /** One-based page, worksheet or section. */
  readonly part?: number | undefined;
  /** Distinct parts to read together under a shared output budget. */
  readonly parts?: readonly number[];
  /** One-based line within that part. */
  readonly from?: number | undefined;
  /** Maximum number of lines requested. */
  readonly limit?: number | undefined;
  /** Optional A1 range on a worksheet. */
  readonly range?: string | undefined;
}
