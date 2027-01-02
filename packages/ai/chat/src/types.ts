import type { AiChatDocumentResult, AiChatOutcome, AiChatReference, AiChatReferences } from "./document/types";
import type { QuireKitChatQuestionAnswer, QuireKitTheme } from "@quirekit/ui";
import type { QuireAiQuestion, QuireAiSessionActions, QuireAiTaskStep, QuireAiModelRequestUsage, QuireDocumentChange, QuireDocumentReviewProgress, QuireDocumentSdk, QuireDocumentSelectionSource } from "@quirekit/ai-runtime";
import type { AiChatCompaction, AiChatContextLimit, AiChatContextUsage, AiChatConversationLibrary, AiChatConversationSummary } from "./conversations/types";
import type { AiChatEvidence, AiChatAttachment, AiChatAttachmentOptions, AiChatPageRenderer } from "./attachments/types";
import type { AiChatStartPage } from "./start/types";

/** Capability flags declared by one application-supplied chat model. */
export interface AiChatModelCapabilities {
  /** Whether the model can directly inspect image attachments. */
  readonly vision: boolean;
  /** Whether the model can consume file attachments without preprocessing. */
  readonly files?: boolean | undefined;
  /** Whether the model exposes a reasoning mode to the application adapter. */
  readonly reasoning?: boolean | undefined;
}

/** Reasoning effort of a configured model. */
export type AiChatThinkingLevel = "off" | "high" | "max";

/** Provider-neutral model identity shown by the conversation workspace. */
export interface AiChatModelDescriptor {
  /** Stable application model id. */
  readonly id: string;
  /** Human-readable model name. */
  readonly label: string;
  /** Human-readable provider name. */
  readonly provider: string;
  /** Optional provider-admitted completion budget for document authoring turns. */
  readonly maxOutputTokens?: number | undefined;
  /** Optional declared total context window for conversation budgeting. */
  readonly contextWindowTokens?: number | undefined;
  /** Usable context suggested for this model, such as the end of its lower price tier; people can choose another. */
  readonly suggestedContextTokens?: number | undefined;
  /** Reasoning effort the model is configured with, shown beside the conversation; absent when unknown. */
  readonly thinkingLevel?: AiChatThinkingLevel | undefined;
  /** Capabilities used for honest routing decisions. */
  readonly capabilities: AiChatModelCapabilities;
}

/** A command offered after `/` in the composer. */
export interface AiChatSlashCommand {
  /** Stable identity. */
  readonly id: string;
  /** Name people pick, shown as `/name` in the draft and the conversation. */
  readonly label: string;
  /** One line under the name in the menu. */
  readonly description?: string | undefined;
  /** What the model reads in place of `/name`, written by the AI core. */
  readonly prompt: string;
}

/** Submission details beyond the draft. */
export interface AiChatSubmitInput {
  /** Explicitly selected or inspected locations, without page content. */
  readonly references?: readonly AiChatReference[] | undefined;
  /** What the model reads instead of the draft; the conversation shows the draft. */
  readonly modelPrompt?: string | undefined;
  /** Images and files sent with the request. */
  readonly attachments?: readonly AiChatAttachment[] | undefined;
}

/** Visible application-owned provider connection state. */
export interface AiChatProviderStatus {
  /** Stable status used only for product presentation. */
  readonly state: "connected" | "fallback" | "local";
  /** Localized safe status label; backend errors must not be displayed here. */
  readonly label: Readonly<Record<"zh-CN" | "en", string>>;
}

/** Product language supported by the AI workspace. */
export type AiChatLocale = "zh-CN" | "en";

/** Text in one language, or in each language the workspace supports. */
export type AiChatText = string | Readonly<Record<AiChatLocale, string>>;

/** How one of the application's own tools reads in the conversation. */
export interface AiChatToolPresentation {
  /** What it does, such as "Search contracts". */
  readonly label: AiChatText;
  /** What it says while it runs, such as "Searching contracts"; Chinese defaults to 正在 followed by the label, English to the label. */
  readonly running?: AiChatText | undefined;
  /** Icon registry name; a general tool icon when omitted. */
  readonly icon?: string | undefined;
}

/** How far one running tool call has come. */
export interface AiChatToolProgress {
  /** Units of work finished. */
  readonly done?: number | undefined;
  /** Units of work in total, alongside `done`. */
  readonly total?: number | undefined;
  /**
   * What it is doing now, in the person's language; shown when there is nothing to count.
   * On a finished trace of the host's own tool it stays beside the title, such as the name of the file that was read.
   */
  readonly summary?: string | undefined;
}

/**
 * What a responder may throw. Only `userMessage` is shown as written; the message of any other error stays hidden,
 * since it may quote a provider's response.
 */
export interface AiChatFailure {
  /** Known category such as `rate-limited`, which also decides the actions offered under the answer. */
  readonly code?: string | undefined;
  /** What went wrong and what to do about it, in the person's language. */
  readonly userMessage?: string | undefined;
}

/** Appearance shared by the workspace and any separately mounted settings dialog. */
export interface AiChatPresentation {
  /** Immutable theme snapshot applied to the workspace surface. */
  readonly theme: QuireKitTheme;
  /** Current product language. */
  readonly locale: AiChatLocale;
}

/** Application-owned entry point for configuring the active provider connection. */
export interface AiChatProviderSettingsAction {
  /**
   * Opens the host's settings without transferring credential ownership to Chat.
   * @param presentation - Current appearance and language at the time of opening.
   */
  open(presentation?: AiChatPresentation): void;
}

/** Application action shown as an icon button in the workspace header, such as a skill library. */
export interface AiChatHeaderAction {
  /** Stable identifier. */
  readonly id: string;
  /** Accessible label and tooltip. */
  readonly label: string;
  /** Icon name from the QuireKit icon registry. */
  readonly icon: string;
  /** Keep the action on the title bar as an icon button; other actions sit in its menu. */
  readonly pinned?: boolean;
  /** @param locale - Live workspace language. @returns Accessible label in that language. */
  labelForLocale?(locale: AiChatLocale): string;
  /** @param presentation - Current appearance for actions mounting their own dialogs. */
  run(presentation?: AiChatPresentation): void;
}

/** Host-owned persistence boundary for the selected Chat model profile. */
export interface AiChatModelSelectionStore {
  /**
   * Loads the previously selected model id.
   *
   * @returns Persisted model id or undefined when no preference exists.
   */
  loadSelectedModelId(): string | undefined | Promise<string | undefined>;
  /**
   * Persists the selected model id outside the Chat package.
   *
   * @param modelId - Selected application model id.
   */
  saveSelectedModelId(modelId: string): void | Promise<void>;
  /** @returns Models kept on top of the model menu, in order; absent keeps none. */
  loadPinnedModelIds?(): readonly string[] | undefined | Promise<readonly string[] | undefined>;
  /** @param ids - Models kept on top of the model menu, in order. */
  savePinnedModelIds?(ids: readonly string[]): void | Promise<void>;
  /** @returns The thinking level last chosen for each model, by model id. */
  loadThinkingLevels?(): Readonly<Record<string, AiChatThinkingLevel>> | undefined | Promise<Readonly<Record<string, AiChatThinkingLevel>> | undefined>;
  /** @param levels - The thinking level last chosen for each model, by model id. */
  saveThinkingLevels?(levels: Readonly<Record<string, AiChatThinkingLevel>>): void | Promise<void>;
  /** @returns The usable context last chosen for each model, by model id. */
  loadContextLimits?(): Readonly<Record<string, AiChatContextLimit>> | undefined | Promise<Readonly<Record<string, AiChatContextLimit>> | undefined>;
  /** @param limits - The usable context last chosen for each model, by model id. */
  saveContextLimits?(limits: Readonly<Record<string, AiChatContextLimit>>): void | Promise<void>;
}

/** Chronological audited execution entry attached to one assistant turn. */
export interface AiChatExecutionTraceEntry {
  /** Stable trace identity within one Agent run. */
  readonly id: string;
  /** Stable Agent run identity. */
  readonly runId: string;
  /** Execution family shown in the timeline. */
  readonly kind: "agent" | "model" | "policy" | "tool-call" | "tool-result" | "editor";
  /** Current lifecycle state. */
  readonly status: "pending" | "running" | "succeeded" | "failed" | "cancelled";
  /** Bounded public label. */
  readonly label: string;
  /** Optional bounded public detail. */
  readonly detail?: string | undefined;
  /** Exact model-visible tool name when applicable. */
  readonly toolName?: string | undefined;
  /** Opaque SDK operation identity supplied by the adapter, never inferred from tool names. */
  readonly operationId?: string | undefined;
  /** Redacted and bounded tool arguments when applicable. */
  readonly arguments?: unknown;
  /** Redacted and bounded tool result when applicable. */
  readonly result?: unknown;
  /** How far a running tool call has come. */
  readonly progress?: AiChatToolProgress | undefined;
  /** ISO start timestamp. */
  readonly startedAt: string;
  /** ISO completion timestamp. */
  readonly finishedAt?: string | undefined;
  /** Measured duration after completion. */
  readonly durationMs?: number | undefined;
  /** Per-request accounting attached to the task's terminal trace. */
  readonly requests?: readonly QuireAiModelRequestUsage[] | undefined;
  /** Stable safe failure code when applicable. */
  readonly errorCode?: string | undefined;
}

/** Incrementally rendered assistant text in one chronological message slot. */
export interface AiChatContentMessagePart {
  /** Stable part identity within one assistant message. */
  readonly id: string;
  /** Visible assistant-text discriminator. */
  readonly kind: "content";
  /** Text accumulated only while this part remains the active tail part. */
  readonly content: string;
}

/** Raw provider reasoning rendered at its exact arrival position. */
export interface AiChatReasoningMessagePart {
  /** Stable part identity within one assistant message. */
  readonly id: string;
  /** Raw-reasoning discriminator. */
  readonly kind: "reasoning";
  /** Streaming or completed presentation state. */
  readonly status: "streaming" | "available";
  /** Provider-authored reasoning content exactly as received. */
  readonly content: string;
  /** Arrival of the first text in milliseconds since the Unix epoch; absent in older conversations. */
  readonly startedAt?: number | undefined;
  /** End of the stream in milliseconds since the Unix epoch; absent in older conversations. */
  readonly endedAt?: number | undefined;
}

/** One audited Agent event rendered at its exact first-arrival position. */
export interface AiChatTraceMessagePart {
  /** Stable part identity derived from the trace identity. */
  readonly id: string;
  /** Audited-trace discriminator. */
  readonly kind: "trace";
  /** Latest immutable snapshot for this trace identity. */
  readonly entry: AiChatExecutionTraceEntry;
}

/** First-arrival slot for an SDK operation, including adapters without trace events. */
export interface AiChatDocumentMessagePart {
  /** Stable chronological slot identity. */
  readonly id: string;
  /** Document operation discriminator. */
  readonly kind: "document";
  /** SDK operation whose current facts belong in this slot. */
  readonly operationId: string;
}

/** Review request anchored where the SDK first asked for a decision. */
export interface AiChatReviewMessagePart {
  /** Stable chronological slot identity. */
  readonly id: string;
  /** Review discriminator. */
  readonly kind: "review";
  /** Retained review identity; settlement does not move the slot. */
  readonly reviewId: string;
}

/** Chronological assistant output part updated only in its original slot. */
/** Words the person added while the answer was being written, where the model read them. */
export interface AiChatSteerMessagePart {
  /** Stable chronological slot identity. */
  readonly id: string;
  /** Steering discriminator. */
  readonly kind: "steer";
  /** What the person added. */
  readonly content: string;
}

/** Where the conversation was compacted: earlier turns were summarized for the model, and stay readable here. */
export interface AiChatCompactionMessagePart {
  /** Stable chronological slot identity. */
  readonly id: string;
  /** Compaction discriminator. */
  readonly kind: "compaction";
  /** State and outcome; absent on markers stored before compactions were reported. */
  readonly compaction?: AiChatCompaction | undefined;
}

/** Serializable user decisions. The live continuation only exists on the active run. */
export interface AiChatQuestionPart {
  /** Unique across turns, including when a provider reuses a tool call id. */
  readonly id: string;
  /** Discriminator for question projection. */
  readonly kind: "question";
  /** Requested decisions in order. */
  readonly questions: readonly QuireAiQuestion[];
  /** Only pending cards accept input. */
  readonly state: "pending" | "answered" | "expired";
  /** Local answer draft or confirmed answers. */
  readonly answers: readonly QuireKitChatQuestionAnswer[];
}

/** Latest reported state of a plan or helper group. */
export interface AiChatTaskPart {
  /** Stable per-run progress identity. */
  readonly id: string;
  /** Discriminator for progress projection. */
  readonly kind: "tasks";
  /** Whether the steps correspond to independent helpers. */
  readonly parallel: boolean;
  /** Last reported status of each step. */
  readonly steps: readonly QuireAiTaskStep[];
}

export type AiChatMessagePart =
  | AiChatQuestionPart
  | AiChatTaskPart
  | AiChatCompactionMessagePart
  | AiChatContentMessagePart
  | AiChatReasoningMessagePart
  | AiChatTraceMessagePart
  | AiChatDocumentMessagePart
  | AiChatReviewMessagePart
  | AiChatSteerMessagePart;

/** Conversation message rendered by the workspace. */
export interface AiChatMessage {
  /** Application model key, without any connection credentials. */
  readonly modelId?: string | undefined;
  /** Bounded file locations from completed tool operations. */
  readonly evidence?: readonly AiChatEvidence[] | undefined;
  /** Model identity that received these references. Older messages require explicit reuse. */
  readonly attachmentScope?: string | undefined;
  /** Explicitly selected or inspected locations, without page content. */
  readonly references?: readonly AiChatReference[] | undefined;
  /** Stable message id within one conversation. */
  readonly id: string;
  /** Author role. */
  readonly role: "assistant" | "user";
  /** User plain text or assistant-authored safe Markdown source. */
  readonly content: string;
  /** Excerpt attached to this user message at submission, including an empty string for non-text content. */
  readonly selectionQuote?: string | undefined;
  /** Images and files the person sent with this message. */
  readonly attachments?: readonly AiChatAttachment[] | undefined;
  /** Ordered raw provider reasoning, text, and audited execution parts. */
  readonly parts?: readonly AiChatMessagePart[] | undefined;
  /** Host-supplied detail shown with this answer, such as verified citations. */
  readonly detail?: unknown;
  /** The completed answer is displayed by the host's detail slot. */
  readonly contentInDetail?: true;
  /** ISO timestamp retained for product persistence adapters. */
  readonly createdAt: string;
  /** Settled presentation state; independent of committed document effects. */
  readonly status?: "pending" | "streaming" | "complete" | "stopped" | "error";
  /** Stable terminal category retained independently for each historical turn. */
  readonly errorCode?: string | undefined;
  /** The application's own explanation of the failure, shown instead of the general one for its category. */
  readonly errorMessage?: string | undefined;
  /** Whether the assistant turn is still being produced. */
  readonly pending?: boolean | undefined;
  /** Native session entry this answer ended at, where a conversation branched from it continues. */
  readonly sessionEntryId?: string | undefined;
}

/** Host-owned authorization preset selected for one AI conversation turn. */
export type AiChatAuthorizationMode =
  | "request-approval"
  | "full-access";

/** Host wording for one authorization preset, already in the product locale. */
export interface AiChatAuthorizationPresentation {
  /** Short label on the composer button and in the menu. */
  readonly label: string;
  /** One-line explanation under the menu label. */
  readonly description: string;
}

/** Durable Host persistence seam for the selected AI authorization preset. */
export interface AiChatAuthorizationModeStore {
  /**
   * Loads the last explicit authorization preset.
   *
   * @returns Persisted preset, or undefined when no preference exists.
   */
  loadAuthorizationMode(): Promise<AiChatAuthorizationMode | undefined>;
  /**
   * Persists one explicit authorization preset.
   *
   * @param mode - Validated Host-owned preset.
   */
  saveAuthorizationMode(mode: AiChatAuthorizationMode): Promise<void>;
}

/** Serializable document event projected by the public SDK. */
export type AiChatDocumentEvent = Parameters<Parameters<QuireDocumentSdk["subscribe"]>[0]>[0];
/** Authoritative operation facts, independent of model or presentation success. */
export type AiChatDocumentOperation = Extract<AiChatDocumentEvent, { type: "operation" }>["operation"];
/** Candidate facts owned by the document SDK, never by the UI. */
export type AiChatEditPreview = Extract<AiChatDocumentEvent, { type: "preview" }>["preview"];
/** Explicit user decision; this alone does not prove a commit. */
export type AiChatEditPreviewDecision = "approved" | "rejected";
/** Retained review state associated with its originating message. */
export interface AiChatReview {
  /** Stable source message identity. */
  readonly messageId: string;
  /** Complete serialized candidate and source supplied by the SDK. */
  readonly preview: AiChatEditPreview;
  /** User decision, or pending while no decision was made. */
  readonly state: "pending" | "approved" | "rejected" | "expired";
  /** What became of the changes in the document, for a review of a whole request; follows undo, redo and decisions made there. */
  readonly progress?: QuireDocumentReviewProgress | undefined;
  /** State the model was told last, and the answer that received it. */
  readonly told?: { readonly state: string; readonly messageId: string } | undefined;
}
/** What became of one earlier request's edits, for the model. Taken from the review and the document, never from the conversation's text. */
export interface AiChatReviewFact {
  /** Beginning of the person's request. */
  readonly request: string;
  /** Beginnings of the first changed places. */
  readonly changes: readonly string[];
  /** State of the review card. */
  readonly decision: AiChatReview["state"];
  /** Counts read from the document, when it can tell. */
  readonly progress?: QuireDocumentReviewProgress | undefined;
}
/** Thin application adapter to a persistent harness session. */
export interface AiChatResponder {
  /** Run against the public document SDK; never reconstruct native history from UI messages.
   * A rejection may carry an {@link AiChatFailure}, whose `userMessage` is shown under the answer.
   * @param request - Captured turn and its observers.
   * @returns Settled harness output.
   */
  respond(request: AiChatResponderRequest): Promise<AiChatResponderResult>;
  /** Start a fresh native conversation after the current run settles. */
  reset(): void | Promise<void>;
  /**
   * Continues a stored native conversation, or starts a new one when no session is given; used when people switch
   * conversations. A responder without it cannot keep the model's memory across conversations and is reset instead.
   * @param sessionId - Native session of the conversation, from an earlier result.
   */
  open?(sessionId: string | undefined): void | Promise<void>;
  /** @param sessionId - Native session to delete with its stored transcript. */
  remove?(sessionId: string): void | Promise<void>;
  /**
   * Adds the person's message to the running request; the model reads it before its next step.
   * @param text - What the person adds.
   * @returns Whether the running request took it; false leaves it to the queue.
   */
  steer?(text: string): Promise<boolean>;
  /**
   * Summarizes the conversation to free context.
   * @param model - Model that writes the summary, the one selected now.
   * @param settings - Optional focus, current preferences, cancellation and progress.
   * @returns Whether it was compacted; false when there was nothing to compact or it was stopped.
   */
  compact?(model: AiChatModelDescriptor, settings?: {
    /** Requested focus of this summary. */
    readonly focus?: string | undefined;
    /** Thinking level selected for this conversation. */
    readonly thinkingLevel?: AiChatThinkingLevel | undefined;
    /** Usable context the refreshed estimate is measured against, in tokens. */
    readonly contextTokens?: number | undefined;
    /** Stops the summary and leaves the conversation unchanged. */
    readonly signal?: AbortSignal | undefined;
    /** @returns State of the reviewed edits when the summary is written. */
    readonly reviews?: (() => readonly AiChatReviewFact[]) | undefined;
    /** Receives the start and the outcome. */
    readonly onCompaction?: ((compaction: AiChatCompaction) => void) | undefined;
    /** Receives the estimated size after a successful compaction. */
    readonly measured?: (context: AiChatContextUsage) => void;
  }): Promise<boolean>;
  /**
   * Copies a stored session up to one of its entries, for a conversation branched from an answer.
   * @param sessionId - Session to copy.
   * @param entryId - Last entry the copy keeps.
   * @returns The copy's session id, or undefined when it cannot be copied.
   */
  fork?(sessionId: string, entryId: string): Promise<string | undefined>;
  /** Release the harness session during product destruction. */
  destroy(): void | Promise<void>;
}
/** Immutable request passed to a model adapter. */
export interface AiChatResponderRequest {
  /** @param source - A verified reference read, never a model-generated claim. */
  readonly onSource?: (source: AiChatEvidence) => void;
  /** User-approved maximum for this task. */
  readonly helperLimit?: number | undefined;
  /** Explicit preferences. Never grant permissions or replace task instructions. */
  readonly preferences?: string | undefined;
  /** Documents available for on-demand follow-up. Never inline these in the new request. */
  readonly previousAttachments?: readonly AiChatAttachment[] | undefined;
  /** Model-specific context budget for new references. */
  readonly attachmentPreviewChars?: number | undefined;
  /** Local semantic ranking, when the workspace supplies it. */
  readonly rankAttachments?: AiChatAttachmentOptions["rank"];
  /** Optional interactions bound to this turn and its cancellation signal. */
  readonly actions?: QuireAiSessionActions | undefined;
  /** Product-assigned turn identity, separate from SDK operation identities. */
  readonly id: string;
  /** Literal user request. */
  readonly prompt: string;
  /** Images and files sent with the request; images only when the model can see them. */
  readonly attachments?: readonly AiChatAttachment[] | undefined;
  /** Selected application model. */
  readonly model: AiChatModelDescriptor;
  /** Thinking level chosen for the model; absent when the model does not reason. */
  readonly thinkingLevel?: AiChatThinkingLevel | undefined;
  /** Authorization preset frozen for this turn. */
  readonly authorizationMode: AiChatAuthorizationMode;
  /** Public document capability port. */
  readonly document: QuireDocumentSdk;
  /** Selection and revision captured before asynchronous model resolution. */
  readonly requestId: string;
  /** Cancellation authority for this turn. */
  readonly signal: AbortSignal;
  /** Appends assistant content and optionally replaces the current answer detail in the same update. */
  readonly onContentDelta: (content: string, detail?: unknown) => void;
  /** Provider-supplied visible reasoning. */
  readonly onReasoningDelta: (content: string) => void;
  /** Ends the current visible reasoning block without waiting for the final answer. */
  readonly onReasoningEnd?: (() => void) | undefined;
  /** Usable context chosen for the model, in tokens. */
  readonly contextTokens?: number | undefined;
  /** What became of earlier edits since the model was last told; absent when nothing changed. */
  readonly reviewUpdates?: readonly AiChatReviewFact[] | undefined;
  /** @returns State of every reviewed edit, for a summary written while the request runs. */
  readonly reviews?: (() => readonly AiChatReviewFact[]) | undefined;
  /** Automatic compactions of this conversation while the request runs. */
  readonly onCompaction?: ((compaction: AiChatCompaction) => void) | undefined;
  /** Sanitized harness progress. */
  readonly onTrace: (entry: AiChatExecutionTraceEntry) => void;
}
/** Settled harness output; document effects are reported separately by the SDK. */
export interface AiChatResponderResult {
  /** Final assistant response. */
  readonly content: string;
  /** Serializable presentation data for the host's answer detail slot. */
  readonly detail?: unknown;
  /** Replaces streamed text with the final answer, which the detail slot can render. */
  readonly contentInDetail?: true;
  /** Durable harness session identity when available. */
  readonly sessionId?: string;
  /** Context the run used against the model's window, when the provider reported usage. */
  readonly context?: AiChatContextUsage | undefined;
  /** Native session entry the request ended at. */
  readonly entryId?: string | undefined;
}

/** Application-owned configuration for one independent conversation controller. */
export interface AiChatWorkspaceOptions {
  /** @returns Native delivery actions, only after a verified committed document operation. */
  readonly delivery?: (() => AiChatDocumentResult | undefined) | undefined;
  /** Usable context for models without a suggestion of their own, in tokens; default 400,000. */
  readonly defaultContextTokens?: number | undefined;
  /** Host-provided unit prices per million tokens, keyed by application model ID. */
  readonly modelPrices?: Readonly<Record<string, { currency: string; input: number; output: number; cacheRead: number; cacheWrite?: number }>>;
  /** Host-defined project namespace for preferences, falling back to the document key. */
  readonly projectKey?: string | undefined;
  /** Insert the original image at the active editor location. */
  readonly insertAttachment?: ((file: AiChatAttachment) => Promise<boolean>) | undefined;
  /** Offer optional automatic delegation for sufficiently large independent tasks. */
  readonly parallelPlanning?: boolean | undefined;
  /** Names, icons and wording of the application's own tools, by tool name. Tools not listed show a general name. */
  readonly tools?: Readonly<Record<string, AiChatToolPresentation>> | undefined;
  /** On-demand candidates and native navigation for this editor. */
  readonly references?: AiChatReferences | undefined;
  /** @param requestId - Native request. @returns A finalizer that stops tracking this turn and reports only confirmed changes. */
  readonly watchEdits?: ((requestId: string) => () => AiChatDocumentResult | undefined) | undefined;
  /** Public document capability port bound to this editor instance. */
  readonly document: QuireDocumentSdk;
  /** Persistent harness adapter for this conversation. */
  readonly responder: AiChatResponder;
  /** Initial model. */
  readonly primaryModel: AiChatModelDescriptor;
  /** Other configured models. */
  readonly availableModels?: readonly AiChatModelDescriptor[];
  /** Optional model preference storage. */
  readonly modelSelectionStore?: AiChatModelSelectionStore;
  /** Initial write policy; defaults to approval. */
  readonly defaultAuthorizationMode?: AiChatAuthorizationMode;
  /** Host policy for a restricted workflow. Present it without an editable menu or saved preference. */
  readonly fixedAuthorizationMode?: AiChatAuthorizationMode;
  /** Host wording for presets whose effect the generic labels do not describe. */
  readonly authorizationPresentation?: Partial<Record<AiChatAuthorizationMode, AiChatAuthorizationPresentation>>;
  /** Optional authorization preference storage. */
  readonly authorizationModeStore?: AiChatAuthorizationModeStore;
  /** Whether the composer offers multiple authorization modes. Defaults to true. */
  readonly authorizationModeSelection?: boolean;
  /** Whether the composer shows the model picker. Defaults to true. Turn it off when the host picks models in its own settings. */
  readonly modelSelection?: boolean;
  /** Safe connection presentation. */
  readonly providerStatus?: AiChatProviderStatus;
  /** Application connection settings entry. */
  readonly providerSettings?: AiChatProviderSettingsAction;
  /** Application actions shown in the header before the connection settings. */
  readonly headerActions?: readonly AiChatHeaderAction[];
  /** Commands offered after `/` in the composer, such as skills; read when the menu opens. */
  readonly slashCommands?: (() => readonly AiChatSlashCommand[]) | undefined;
  /** Product title. */
  readonly title?: string;
  /** Prompt placeholder for the host workflow. */
  readonly composerPlaceholder?: string | undefined;
  /** Minimum rows for a docked prompt. Longer drafts expand automatically. */
  readonly composerRows?: 1 | 2;
  /** Greeting, tasks and templates of an empty conversation; default a few general document tasks. */
  readonly startPage?: AiChatStartPage | ((locale: "zh-CN" | "en") => AiChatStartPage) | undefined;
  /** Attachment enablement or workspace limits and services. Defaults to enabled with built-in local readers. */
  readonly attachments?: boolean | AiChatAttachmentOptions | undefined;
  /** Optional local page renderer factory. Return undefined for unsupported attachments. */
  readonly attachmentRenderer?: ((file: File) => AiChatPageRenderer | undefined) | undefined;
  /** Stored conversations; with `documentKey`, people keep several conversations per document across reloads. */
  readonly conversations?: AiChatConversationLibrary | undefined;
  /** Document the conversations belong to, as the host names it. */
  readonly documentKey?: string | undefined;
  /**
   * Conversation shown when the controller starts, taken from an earlier controller's snapshot
   * (the same document reopened). Unsettled reviews become expired and unfinished replies stopped:
   * their candidates belonged to the earlier document SDK. Model memory belongs to the responder.
   */
  readonly restore?: AiChatRestoredConversation;
  /** Shows raw view and structure differences on review cards, for developers. */
  readonly diagnostics?: boolean;
  /** Opens the steps of an answer while it is being written; they fold once it ends unless the reader chose otherwise. Default: folded. */
  readonly openProcess?: boolean | undefined;
  /**
   * Shows one listed change in the document; omitted leaves the list static.
   * @param review - Review holding the change; its state tells which document is current.
   * @param change - Change to show.
   */
  readonly locateChange?: (review: AiChatReview, change: QuireDocumentChange) => void;
  /**
   * Resolves an image a review card shows for a changed object; omitted lists such objects by name only.
   * @param source - Host media reference of the presented image.
   * @returns Displayable image, released by the card when it stops showing it, or null when it cannot be shown.
   */
  readonly resolveImage?: (source: unknown) => Promise<AiChatImage | null>;
}

/** Displayable image a host lends a review card. */
export interface AiChatImage {
  /** URL an image element can show. */
  readonly url: string;
  /** Frees the URL once the card no longer shows it. */
  release(): void;
}
/** A follow-up accepted for a future turn in this document binding. */
export interface AiChatQueuedRequest {
  /** Explicitly selected or inspected locations, without page content. */
  readonly references?: readonly AiChatReference[] | undefined;
  /** Stable identity for withdrawing one unsent request. */
  readonly id: string;
  /** Original files retained while editing an unsent request. */
  readonly attachments?: readonly AiChatAttachment[] | undefined;
  /** Literal accepted prompt. */
  readonly prompt: string;
  /** Selection excerpt fixed when the follow-up was queued. */
  readonly selectionQuote?: string | undefined;
}

/** The optional selection quote for the next chat turn, independent of the editor selection itself. */
export interface AiChatDraftSelection extends QuireDocumentSelectionSource {
  /** Remove this selection from automatic context until a different selection is made. */
  dismiss(): void;
}

/** Immutable presentation snapshot, independent of Vue and panel lifetime. */
export interface AiChatSnapshot {
  /** Live actions for the latest changed document. Excluded from stored conversations. */
  readonly outcome?: AiChatOutcome | undefined;
  /** Live, bounded results in consecutive native document revisions. */
  readonly checkpoints?: readonly AiChatOutcome[] | undefined;
  /** Identity of the displayed conversation. */
  readonly conversationId: string;
  /** Current editable draft, preserved while generation runs. */
  readonly draft: string;
  /** Local files stay with the composer across panel remounts. */
  readonly draftAttachments?: readonly AiChatAttachment[] | undefined;
  /** Accepted follow-ups in dispatch order. A nonempty idle queue waits for explicit resumption. */
  readonly queued: readonly AiChatQueuedRequest[];
  /** Ordered visible messages; never used as model authority. */
  readonly messages: readonly AiChatMessage[];
  /** Available model profiles. */
  readonly models: readonly AiChatModelDescriptor[];
  /** Selected model identity. */
  readonly selectedModelId: string;
  /** Thinking level chosen for the selected model; absent when the model does not reason. */
  readonly thinkingLevel?: AiChatThinkingLevel | undefined;
  /** Models kept on top of the model menu, in order. */
  readonly pinnedModelIds: readonly string[];
  /** Effective write policy for the active turn, or the user's next-turn preference while idle. */
  readonly authorizationMode: AiChatAuthorizationMode;
  /** Whether a run or session reset is in flight. */
  readonly pending: boolean;
  /** Full candidate review history for this conversation. */
  readonly reviews: readonly AiChatReview[];
  /** SDK events retaining committed effects even when the model later fails. */
  readonly documentEvents: readonly AiChatDocumentEvent[];
  /** Owning assistant message for each observed document operation. */
  readonly operationMessageIds: Readonly<Record<string, string>>;
  /** Localized presentation uses this typed terminal failure category. */
  readonly errorCode?: string | undefined;
  /** Title of the displayed conversation when conversations are stored. */
  readonly conversationTitle?: string | undefined;
  /** Native harness session of the displayed conversation, once it has answered. */
  readonly sessionId?: string | undefined;
  /** Context the last answer used, when known. */
  readonly context?: AiChatContextUsage | undefined;
  /** Usable context for the selected model: the person's choice, else the model's suggestion, else the default. */
  readonly contextLimit?: AiChatContextLimit | undefined;
  /** Whether the person's own compaction is running. It can be stopped, and new requests join the queue. */
  readonly compacting?: boolean | undefined;
  /** Stored conversations of this document, newest first with pinned ones on top; absent when conversations are not stored. */
  readonly conversations?: readonly AiChatConversationSummary[] | undefined;
}
/** Displayed conversation a new controller continues from. */
export type AiChatRestoredConversation = Pick<AiChatSnapshot, "conversationId" | "messages" | "reviews" | "documentEvents" | "operationMessageIds">;

/** Headless controller retained by the product, never by a mounted component. */
export interface AiChatController {
  /** Settles once initial conversation restoration releases the composer. Absent for synchronous hosts. */
  readonly ready?: Promise<void>;
  /** @param file - Library file. @param action - User choice. @param signal - Dialog lifetime. @returns Whether the change was saved. */
  manageFile?(file: AiChatAttachment, action: "remove" | "retain" | "forget" | "reparse", signal: AbortSignal): Promise<boolean>;
  /** @param messageId - Owning answer. @param resume - Also branch before this request. @returns Whether restoration succeeded. */
  restoreCheckpoint?(messageId: string, resume: boolean): Promise<boolean>;
  /** Update or confirm a live question.
   * @param id - Question part identity.
   * @param answers - User selections and typed answers.
   * @param draft - Keep editing without resuming the model.
   * @returns Whether the batch belonged to the pending request and was accepted.
   */
  answerQuestion(id: string, answers: readonly QuireKitChatQuestionAnswer[], draft?: boolean): boolean;
  /** Stable application configuration. */
  readonly options: AiChatWorkspaceOptions;
  /** Live composer quote, when supported by the document binding. */
  readonly selectionReference?: AiChatDraftSelection | undefined;
  /** Read the current immutable projection.
   * @returns Snapshot for a framework adapter.
   */
  getSnapshot(): AiChatSnapshot;
  /** Observe presentation state. Disposing a subscription never cancels execution.
   * @param listener - Snapshot observer.
   * @returns Subscription disposal function.
   */
  subscribe(listener: (snapshot: AiChatSnapshot) => void): () => void;
  /** Update the controlled draft.
   * @param text - Literal composer content.
   */
  setDraft(text: string): void;
  /** @param files - Local files selected for this draft, without sending them. */
  setDraftAttachments(files: readonly AiChatAttachment[]): void;
  /** Select and persist a model for the next turn.
   * @param id - Configured model identity.
   */
  selectModel(id: string): void;
  /** @param level - Thinking level for the selected model, remembered for that model. */
  selectThinkingLevel(level: AiChatThinkingLevel): void;
  /** @param limit - Usable context for the selected model, remembered for that model. */
  selectContextLimit(limit: AiChatContextLimit): void;
  /** @param id - Model. @param pinned - Whether it stays on top of the model menu. */
  pinModel(id: string, pinned: boolean): void;
  /** Selects the next pinned model, or the next model when none is pinned. */
  cycleModel(): void;
  /** @returns Whether the draft was added to the running request; false when nothing runs or the responder cannot take it. */
  steer(): Promise<boolean>;
  /** @param id - Active plan. @param text - Requested plan change. @returns Whether the model accepted the guidance. */
  directPlan?(id: string, text: string): Promise<boolean>;
  /** @param id - Active helper group. @param index - Helper ordinal. @returns Whether this helper was still running. */
  stopHelper?(id: string, index: number): boolean;
  /**
   * Compacts the conversation. Requests queued meanwhile are sent when it succeeds and wait for the person otherwise.
   * @param focus - Optional guidance for the summary.
   * @returns Whether the conversation was compacted.
   */
  compactConversation(focus?: string): Promise<boolean>;
  /**
   * Starts a new stored conversation holding this one up to an answer, with the model's memory up to the same point.
   * @param messageId - Answer the new conversation continues from.
   */
  branchConversation(messageId: string): Promise<void>;
  /** Select and persist a write preset for the next turn.
   * @param mode - Explicit product policy.
   */
  selectAuthorizationMode(mode: AiChatAuthorizationMode): void;
  /** Capture the current target synchronously, then submit the draft.
   * @param input - What the model reads instead of the draft, such as picked slash commands expanded.
   * @returns Completion of this turn, with errors retained in the snapshot.
   */
  submit(input?: AiChatSubmitInput): Promise<void>;
  /** Capture the draft and its document target while a turn runs or a queue is paused.
   * @param input - What the model reads instead of the draft, and the files sent with it.
   * @returns Whether the request was accepted and the draft cleared.
   */
  enqueue(input?: AiChatSubmitInput): boolean;
  /** Withdraw one unsent request and release its captured target.
   * @param id - Queued request identity.
   * @returns The withdrawn text for editing, or undefined if it already left the queue.
   */
  withdrawQueued(id: string): string | undefined;
  /** Start the oldest paused request. Subsequent requests advance upon successful completion.
   * @returns Settlement of the turn started by this call.
   */
  resumeQueue(): Promise<void>;
  /** Cancel an active turn without discarding already committed document effects, or a running compaction. */
  stop(): void;
  /** Decide one SDK-owned candidate.
   * @param id - Stable preview identity.
   * @param decision - Explicit user choice.
   * @returns Whether the SDK accepted the decision.
   */
  decidePreview(id: string, decision: AiChatEditPreviewDecision): boolean;
  /** Reset both display and native harness history after cancellation settles. With stored conversations it starts a
   * new conversation and keeps the current one in the list.
   * @returns Completion of the fresh conversation initialization.
   */
  reset(): Promise<void>;
  /** Switch to a stored conversation, or start a new one, after stopping and saving the current one.
   * @param id - Stored conversation, or undefined for a new one.
   * @returns Completion of the switch.
   */
  openConversation(id?: string): Promise<void>;
  /** @param id - Stored conversation. @param title - New title. @returns Completion of the save. */
  renameConversation(id: string, title: string): Promise<void>;
  /** @param id - Stored conversation. @param pinned - Whether it stays on top. @returns Completion of the save. */
  pinConversation(id: string, pinned: boolean): Promise<void>;
  /** Delete a stored conversation and its native transcript; deleting the displayed one opens the next.
   * @param id - Stored conversation.
   * @returns Completion of the deletion.
   */
  removeConversation(id: string): Promise<void>;
  /** Release the document binding and harness at final product teardown.
   * @returns Completion of resource release.
   */
  destroy(): Promise<void>;
}
