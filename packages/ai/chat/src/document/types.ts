import type { AiChatExecutionTraceEntry } from "../types";

/** A native address with a human-readable label, safe to store with a message. */
export interface AiChatReference {
  /** Opaque host identity for navigation, never inferred from prose. */
  readonly key: string;
  /** Human-readable page, range or object. */
  readonly label: string;
  /** Start of a picked occurrence in the literal user prompt, for draft recovery. */
  readonly offset?: number | undefined;
  /** Optional picker hint. */
  readonly description?: string | undefined;
  /** Exact SDK address when the visible label alone would be ambiguous. */
  readonly address?: string | undefined;
}

/** References in the currently bound editor. */
export interface AiChatReferences {
  /** @param query - Lowercase search after @. @param zh - Chinese labels. @returns Bounded candidates. */
  find(query: string, zh: boolean): readonly AiChatReference[];
  /** @param key - Selected candidate. @returns Current reference, absent if its target expired. */
  resolve(key: string): AiChatReference | undefined;
  /** @param key - Stored target. @returns Whether the editor revealed it. */
  locate(key: string): boolean;
  /** @param entry - Successful tool call and result. @returns Sources explicitly read by the assistant. */
  read?(entry: AiChatExecutionTraceEntry): readonly AiChatReference[];
}

/** A live design alternative rendered from the document. */
export interface AiChatDesignChoice {
  /** Name of the offered direction. */
  readonly label: string;
  /** Sample images displayed locally. */
  readonly samples: readonly string[];
  /** @returns Whether the user-selected design could be recorded on this revision. */
  choose(): boolean;
  /** Text placed in the draft for review. */
  readonly prompt: string;
}

/** One local comparison. Image hosts return only their own rendered image data URLs. */
export interface AiChatComparison {
  /** Form of the two sides. */
  readonly kind: "text" | "image";
  /** Brief scope, such as the affected page or an excerpt. */
  readonly label: string;
  /** Original excerpt or image, empty for an inserted slide. */
  readonly before: string;
  /** Current excerpt or image, empty for a deleted slide. */
  readonly after: string;
}

/** Consecutive revision identities can be joined only by the original editor. */
export interface AiChatNativeHistory {
  /** Identity just before the first write. */
  readonly before: unknown;
  /** Identity after the last write. */
  readonly after: unknown;
  /** Editor-owned inverse payload for atomic restoration across several turns. */
  readonly inverse?: unknown;
  /** @returns Whether this is still the live writable tip. */
  current(): boolean;
  /** @param current - Recheck at commit. @param chain - Selected through newest revision, in chronological order.
   * @returns Whether the native editor committed one undoable restore.
   */
  rewind(current: () => boolean, chain: readonly AiChatNativeHistory[]): Promise<boolean>;
}

/** Host capabilities for a real document mutation. These closures never enter chat history. */
export interface AiChatDocumentResult {
  /** Override for editors whose native action is Save instead of downloading a file. */
  readonly deliveryLabel?: string | undefined;
  /** Optional native chain, never serialized. */
  readonly history?: AiChatNativeHistory | undefined;
  /** Name of the changed document. */
  readonly title: string;
  /** What changed or where the document can be seen. */
  readonly detail?: string | undefined;
  /** @returns Whether the affected content was located. */
  readonly show?: (() => boolean) | undefined;
  /** @returns The locally rendered change, absent if the document has moved on. */
  readonly compare?: ((index?: number) => Promise<AiChatComparison | undefined>) | undefined;
  /** Number of independently rendered comparisons. */
  readonly comparisonCount?: number | undefined;
  /** Exports the current document on an explicit click. */
  readonly download?: (() => Promise<void>) | undefined;
  /** @returns Actual design alternatives in the current revision. */
  readonly designs?: (() => readonly AiChatDesignChoice[]) | undefined;
  /** Draft for requesting more design alternatives. */
  readonly moreDesigns?: string | undefined;
  /** @returns Whether the host restored this exact revision in one undoable operation. */
  readonly restore?: (() => Promise<boolean>) | undefined;
}

/** One session-local document checkpoint, tied to its owning answer. */
export interface AiChatOutcome extends AiChatDocumentResult {
  /** Answer that performed the edit. */
  readonly messageId: string;
  /** Whether the native session can also roll back to the preceding turn. */
  readonly canResume: boolean;
}

/** Local display state of a single result card, never persisted or sent to the responder. */
export interface ChatResultState {
  /** An asynchronous host operation is still outstanding. */
  readonly working: boolean;
  /** Current document preview, only after the person requests a comparison. */
  readonly comparison?: AiChatComparison | undefined;
  /** Zero-based preview index. */
  readonly index: number;
  /** A restore cannot proceed before this confirmation opens. */
  readonly confirming: boolean;
  /** Label of the selected design, if any. */
  readonly chosen: string;
  /** Local explanation of an unavailable result. */
  readonly notice: string;
}
