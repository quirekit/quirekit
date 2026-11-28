import type { QuireKitChatReasoningPart, QuireKitChatToolPart } from "@quirekit/ui";

/** A thought or a recognized read-only tool in the assistant timeline. */
export type ProcessStep = QuireKitChatReasoningPart | QuireKitChatToolPart;

/** One visible step or several adjacent finished steps sharing a summary. */
export type ProcessRow = [ProcessStep, ...ProcessStep[]];

/** An uninterrupted sequence before the next answer, write or review. */
export interface ProcessSequence {
  /** Message containing these steps. */
  readonly messageId: string;
  /** Steps in first-arrival order, including any still in flight. */
  readonly steps: readonly ProcessStep[];
}
