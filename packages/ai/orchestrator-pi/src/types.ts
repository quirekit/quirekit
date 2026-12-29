import type {
  AgentMessage,
  Session,
  ThinkingLevel
} from "@earendil-works/pi-agent-core";
import type { Api, Model, Models } from "@earendil-works/pi-ai";
import type { QuireAiModelRequestUsage, QuireAiReferenceLibrary, QuireAiReferenceQuery, QuireAiSessionActions, QuireDocumentSdk, QuireDocumentToolImage } from "@quirekit/ai-runtime";

/** Auditable trace entry kind emitted by the coordinator. */
export type QuireAiAgentTraceKind =
  | "agent"
  | "model"
  | "tool-call"
  | "tool-result";

/** Auditable trace lifecycle state. */
export type QuireAiAgentTraceStatus =
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";

/** One immutable trace snapshot suitable for ordered UI upsert. */
export interface QuireAiAgentTraceEntry {
  /** Stable event identity inside one run. */
  readonly id: string;
  /** Stable run identity. */
  readonly runId: string;
  /** Execution family. */
  readonly kind: QuireAiAgentTraceKind;
  /** Current lifecycle state. */
  readonly status: QuireAiAgentTraceStatus;
  /** Bounded public label. */
  readonly label: string;
  /** Optional bounded public detail. */
  readonly detail?: string | undefined;
  /** Exact model-visible Tool name when applicable. */
  readonly toolName?: string | undefined;
  /** Opaque SDK operation identity shared with document events and commit receipts. */
  readonly operationId?: string | undefined;
  /** Parsed Tool arguments with credential-like fields redacted. */
  readonly arguments?: unknown;
  /** Tool-owned result details with credential-like fields redacted. */
  readonly result?: unknown;
  /** ISO start timestamp. */
  readonly startedAt: string;
  /** ISO completion timestamp. */
  readonly finishedAt?: string | undefined;
  /** Measured duration after completion. */
  readonly durationMs?: number | undefined;
  /** Requests in admission order, attached to the terminal agent entry even on cancellation or failure. */
  readonly requests?: readonly QuireAiModelRequestUsage[] | undefined;
  /** Stable safe failure code when applicable. */
  readonly errorCode?: string | undefined;
}

/** Observes ordered trace snapshots without changing Agent authority. */
export type QuireAiAgentTraceObserver = (
  entry: QuireAiAgentTraceEntry
) => void;

/** Append-only lifecycle event for one provider Tool-call argument stream. */
export type QuireAiPiToolCallStreamEvent =
  | Readonly<{
      /** Tool-call stream started. */
      type: "start";
      /** Provider-issued Tool-call identity. */
      toolCallId: string;
      /** Exact model-visible Tool name. */
      toolName: string;
    }>
  | Readonly<{
      /** Another JSON argument fragment arrived. */
      type: "delta";
      /** Provider-issued Tool-call identity. */
      toolCallId: string;
      /** Exact model-visible Tool name. */
      toolName: string;
      /** Raw append-only JSON argument fragment. */
      delta: string;
    }>
  | Readonly<{
      /** Tool-call arguments reached their complete provider boundary. */
      type: "end";
      /** Provider-issued Tool-call identity. */
      toolCallId: string;
      /** Exact model-visible Tool name. */
      toolName: string;
    }>;

/** Observes raw Tool-call argument ordering without execution authority. */
export type QuireAiPiToolCallStreamObserver = (
  event: QuireAiPiToolCallStreamEvent
) => void;

/** Inputs appended to one persistent native Pi conversation. */
export interface QuireAiPiRunRequest {
  /** A host may temporarily restrict delegation to fewer helpers, including none. */
  readonly helperLimit?: number | undefined;
  /** Interactive facilities of the current conversation, absent for unattended jobs. */
  readonly actions?: QuireAiSessionActions | undefined;
  /** Optional local index for bounded excerpts, search and coverage. */
  readonly references?: QuireAiReferenceLibrary | undefined;
  /** Read a bounded excerpt from this request's explicitly attached reference files. */
  readonly readReference?: ((query: QuireAiReferenceQuery) => string) | undefined;
  /** Read only the requested pages of a reference explicitly supplied to this request. */
  readonly lookReference?: ((file: number, pages: readonly number[], overview: boolean, signal: AbortSignal) => Promise<readonly QuireDocumentToolImage[]>) | undefined;
  /** Stable caller-owned run id. */
  readonly id: string;
  /** Current user instruction. */
  readonly prompt: string;
  /** Images sent with the instruction, for a model that accepts image input. */
  readonly images?: readonly QuireAiPiImage[] | undefined;
  /** Public document authority used by every registered tool. */
  readonly document: QuireDocumentSdk;
  /** Host-captured request that the caller releases after any follow-up review. */
  readonly requestId?: string | undefined;
  /** Optional profile change, preserving this conversation's transcript. */
  readonly runtime?: QuireAiPiModelRuntime | undefined;
  /** Updated instruction derived from the currently available document tools. */
  readonly systemPrompt?: string | undefined;
  /** Caller-owned cancellation signal forwarded to Pi and every Tool. */
  readonly signal: AbortSignal;
  /** Incremental final-answer observer. */
  readonly onContentDelta?: ((content: string) => void) | undefined;
  /** Incremental raw provider-reasoning observer. */
  readonly onReasoningDelta?: ((content: string) => void) | undefined;
  /** Signals that the current provider reasoning block ended, even before a tool or answer arrives. */
  readonly onReasoningEnd?: (() => void) | undefined;
  /** Raw append-only Tool-call argument observer. */
  readonly onToolCallStream?: QuireAiPiToolCallStreamObserver | undefined;
  /** Usable context for this request, in tokens, including one model output; the coordinator default when absent. */
  readonly autoCompactWindow?: number | undefined;
  /** @returns Current state of earlier edits under review, one line each, for a summary written while the request runs. */
  readonly reviews?: (() => readonly string[]) | undefined;
  /** Automatic compactions of this conversation while the request runs. */
  readonly onCompaction?: ((compaction: QuireAiPiCompaction) => void) | undefined;
  /** Ordered auditable trace observer. */
  readonly onTrace?: QuireAiAgentTraceObserver | undefined;
}

/** An image sent with a request. */
export interface QuireAiPiImage {
  /** Image bytes as base64, without a `data:` prefix. */
  readonly data: string;
  /** Media type, such as image/png. */
  readonly mimeType: string;
}

/** Successful result of one complete native Pi Agent run. */
export interface QuireAiPiRunResult {
  /** Final visible assistant response. */
  readonly content: string;
  /** Durable native Pi conversation identity. */
  readonly sessionId: string;
  /** Durable Pi operation identity supplied by the caller. */
  readonly operationId: string;
  /** Successful terminal state, never used for cancelled or budget-limited runs. */
  readonly status: "completed";
  /** Context the last model turn used and the model's window, in tokens, when the provider reported usage. */
  readonly context?: QuireAiPiContextUsage | undefined;
  /** All model requests in this operation, independent of the last-turn context gauge. */
  readonly requests?: readonly QuireAiModelRequestUsage[] | undefined;
  /** Last native entry of this request, where a branched conversation continues from. */
  readonly entryId?: string | undefined;
}

/** Task steps a compaction carried over. */
export interface QuireAiPiKeptPlan {
  /** Finished steps, in order. */
  readonly done: readonly string[];
  /** Steps still to do, in order. */
  readonly remaining: readonly string[];
}

/** What a compaction keeps besides the summary and the recent messages. */
export interface QuireAiPiKeptContext {
  /** Earlier requests in the person's own words, oldest first. */
  readonly requests: readonly string[];
  /** Plan of the unfinished task, also while the recent messages still report it. */
  readonly plan?: QuireAiPiKeptPlan | undefined;
}

/** One compaction of a conversation, reported again whenever its state changes. */
export interface QuireAiPiCompaction extends Partial<QuireAiPiKeptContext> {
  /** Stable identity through all states. */
  readonly id: string;
  /** Current state. The conversation is unchanged unless it completed. */
  readonly status: "running" | "completed" | "stopped" | "failed";
  /** Start in milliseconds since the Unix epoch. */
  readonly startedAt: number;
  /** End in milliseconds since the Unix epoch. */
  readonly endedAt?: number | undefined;
  /** Context in use before the compaction, in tokens. */
  readonly before: number;
  /** Estimated context in use afterwards, in tokens. */
  readonly after?: number | undefined;
  /** Summary the model continues from. */
  readonly summary?: string | undefined;
}

/** Controls of one compaction the person asked for. */
export interface QuireAiPiCompactOptions {
  /** Stops the compaction, leaving the conversation unchanged. */
  readonly signal?: AbortSignal | undefined;
  /** Usable context the refreshed estimate is measured against. */
  readonly autoCompactWindow?: number | undefined;
  /** @returns Current state of earlier edits under review, one line each; read when the summary is written. */
  readonly reviews?: (() => readonly string[]) | undefined;
  /** @param compaction - Start and outcome of this compaction. */
  readonly onCompaction?: ((compaction: QuireAiPiCompaction) => void) | undefined;
}

/** How much of the model's context window a conversation uses. */
export interface QuireAiPiContextUsage {
  /** Last reported usage, or the reconstructed size just after compaction. */
  readonly tokens: number;
  /** The model's context window. */
  readonly window: number;
  /** Automatic compaction boundary, independent of physical model capacity. */
  readonly compactAt?: number | undefined;
  /** True until a provider has measured the shortened conversation. */
  readonly estimated?: boolean | undefined;
}

/** Real Pi model runtime selected by an application or Host profile. */
export interface QuireAiPiModelRuntime {
  /** Pi provider collection, including its authentication and request policies. */
  readonly models: Models;
  /** Pi model passed unchanged to the Agent. */
  readonly model: Model<Api>;
  /** Pi provider stream function passed unchanged to Agent. */
  readonly streamFn: Models["streamSimple"];
  /** Optional Pi-native thinking level. */
  readonly thinkingLevel?: ThinkingLevel | undefined;
}

/** Construction options for one profile-bound Pi coordinator. */
export interface QuireAiPiCoordinatorOptions extends QuireAiPiModelRuntime {
  /** Application-owned instruction based on the actually mounted Tools. */
  readonly systemPrompt: string;
  /** Usable context in tokens, including one model output; default 400,000, never more than the model's window. */
  readonly autoCompactWindow?: number | undefined;
  /** Reads the person's own words from a composed prompt, so compactions can keep them verbatim; default the whole prompt. */
  readonly requestWords?: ((prompt: string) => string) | undefined;
  /** Maximum idle interval within a provider request; human approval is excluded. */
  readonly timeoutMs?: number | undefined;
  /** Maximum model turns admitted before a still-running Tool loop fails closed. */
  readonly maxModelTurns?: number | undefined;
  /** Consecutive turns without document progress that stop the run early; default unlimited within maxModelTurns. */
  readonly maxIdleTurns?: number | undefined;
  /** Helpers one `delegate` call may start, from 2 to 4; the tool is not offered when left out. */
  readonly maxHelpers?: number | undefined;
  /** Opens stored native state, or creates a new conversation after reset. */
  readonly openSession?: ((request: QuireAiPiSessionOpenRequest) => Promise<Session>) | undefined;
}

/** Explicit session-opening intent supplied to an application persistence adapter. */
export interface QuireAiPiSessionOpenRequest {
  /** True after reset; the adapter must create a new conversation. */
  readonly fresh: boolean;
  /** Previous conversation identity when replacing an existing session. */
  readonly previousSessionId?: string | undefined;
}

/** Application-facing coordinator contract around one native Pi Agent. */
export interface QuireAiAgentCoordinator {
  /**
   * Appends a prompt to native session state and lets Pi drive the complete run.
   *
   * @param request - Prompt, native Tools, cancellation, and observers.
   * @returns Final visible Pi response.
   */
  run(request: QuireAiPiRunRequest): Promise<QuireAiPiRunResult>;
  /** Aborts the active run or compaction and clears Pi queues. */
  abort(): void;
  /**
   * Adds a message to the running request, read by the model before its next step.
   * @param text - What the person adds.
   * @returns Whether a running request took it.
   */
  steer(text: string): Promise<boolean>;
  /**
   * @param focus - Optional guidance for the summary.
   * @param runtime - Current model selection, including changes since the last reply.
   * @param measured - Optional receiver of the refreshed estimate.
   * @param options - Cancellation and progress of this compaction.
   * @returns Whether a new compaction entry was committed.
   */
  compact(focus?: string, runtime?: QuireAiPiModelRuntime, measured?: (context: QuireAiPiContextUsage) => void, options?: QuireAiPiCompactOptions): Promise<boolean>;
  /** Waits until the active run and event subscribers settle. */
  waitForIdle(): Promise<void>;
  /** Starts a new conversation after cancelling and settling current work. */
  reset(): Promise<void>;
  /** Closes this coordinator and its session handle after settlement. */
  close(): Promise<void>;
  /** @returns Complete native messages, including tool calls, results and signatures. */
  getTranscript(): Promise<readonly AgentMessage[]>;
  /** @returns Native session identity, initializing the session when necessary. */
  getSessionId(): Promise<string>;
}
