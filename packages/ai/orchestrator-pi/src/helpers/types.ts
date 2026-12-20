import type { Models } from "@earendil-works/pi-ai";
import type { QuireAiModelRequestUsage, QuireDocumentSdk } from "@quirekit/ai-runtime";
import type { PiRunBudgetLimits } from "../run/types";
import type { QuireAiPiModelRuntime } from "../types";

/** What one helper needs to work on the document beside the main conversation. */
export interface PiHelperOptions {
  /** Provider registry the main conversation uses, with the selected provider installed. */
  readonly models: Models;
  /** Model and thinking level of the main conversation. */
  readonly runtime: QuireAiPiModelRuntime;
  /** System instruction of the main conversation. */
  readonly systemPrompt: string;
  /** Same optional working window as the parent. */
  readonly autoCompactWindow?: number | undefined;
  /** Document SDK of the request. */
  readonly document: QuireDocumentSdk;
  /** Captured request the helper edits under, shared with the main conversation. */
  readonly requestId: string;
  /** Run identity of the helper, unique within the request. */
  readonly runId: string;
  /** Main task's request list. Only usage and tool names leave the helper. */
  readonly requests: QuireAiModelRequestUsage[];
  /** Stable helper ordinal within the main task. */
  readonly helper: number;
  /** Prompt that hands the helper its part. */
  readonly prompt: string;
  /** Cancellation of the main run. */
  readonly signal: AbortSignal;
  /** Provider idle deadline in milliseconds. */
  readonly timeoutMs: number;
  /** Turn bounds of the helper. */
  readonly limits: PiRunBudgetLimits;
  /** Whether the model takes image input, so tools that answer with pictures are offered. */
  readonly seesImages: boolean;
}

/** How one helper's work ended. */
export interface PiHelperOutcome {
  /** Whether the helper finished on its own. */
  readonly ok: boolean;
  /** The helper's last visible reply. */
  readonly text: string;
  /** Why it stopped early, when it did. */
  readonly reason?: string | undefined;
  /** Model requests it made. */
  readonly turns?: number | undefined;
  /** Output tokens its model requests produced. */
  readonly output?: number | undefined;
  /** How long it worked, in milliseconds. */
  readonly ms?: number | undefined;
}

/** Starts the helpers of one `delegate` call. */
export interface PiHelperSpawner {
  /** Most helpers one call may start. */
  readonly maxHelpers: number;
  /**
   * @param prompt - Prompt that hands the helper its part.
   * @param index - Position of the part, from 0.
   * @param signal - Cancellation of the call.
   * @returns How the helper's work ended.
   */
  spawn(prompt: string, index: number, signal: AbortSignal): Promise<PiHelperOutcome>;
}
