import type { AiChatOperationResult, AiChatLayout, AiChatLocale, AiChatWorkspaceOptions } from "@quirekit/ai-chat/session";
import type { QuireAiSkillLibrary, QuireDocumentSdk } from "@quirekit/ai-runtime";
import type { QuireKitTheme } from "@quirekit/ui";
import type { QuireAiModelConnection } from "../connection/types";
import type { QuireAiProviderSettingsHandle } from "../provider-settings/types";
import type { QuireAiConversationDatabaseOptions } from "../stores/conversations";

/** Write decision the document SDK asks for before each edit. */
export interface QuireAiDocumentPanelWriteDecision {
  /** Whether the write may run. */
  readonly allowed: true;
  /** Whether the edit waits for the person's review at the end of the request. */
  readonly review: boolean;
}

/** What the panel gives the document SDK it asks the product to create. */
export interface QuireAiDocumentPanelDocumentOptions {
  /** Write policy to pass to the SDK, following the chosen authorization mode. */
  readonly authorizeWrite: () => QuireAiDocumentPanelWriteDecision;
  /**
   * The open document's key when its conversations are stored. Use it as the SDK's document id: stored model sessions
   * are bound to that id and refuse a different one.
   */
  readonly documentKey: string | undefined;
}

/** Inputs for mounting the assistant beside one document. */
export interface QuireAiDocumentPanelOptions {
  /** Review UI for the reply that generated the current host draft. */
  readonly operationResult?: AiChatOperationResult | undefined;
  /** Document that owns the created element. */
  readonly ownerDocument: Document;
  /** Theme inherited from the active editor. */
  readonly theme?: QuireKitTheme | undefined;
  /**
   * Creates the document SDK of the open document once the connection resolves; the panel destroys it.
   * @param options - Write policy and the document key.
   * @returns Document SDK with the system instructions the AI core composes for its document model.
   */
  readonly createDocument: (options: QuireAiDocumentPanelDocumentOptions) => QuireDocumentSdk & { instructions(): string };
  /** Model connection; nothing is contacted before the panel needs it, and a reconnect asks for it again. */
  readonly connection: () => Promise<QuireAiModelConnection>;
  /** Provider settings shared by the page; absent when the host supplies its own connection. */
  readonly settings?: QuireAiProviderSettingsHandle | undefined;
  /** Storage of the chosen model and authorization mode. */
  readonly storage: Storage;
  /**
   * Identifies the open document, so its conversations are listed and kept; read once the connection resolves.
   * Absent keeps one unsaved conversation.
   */
  readonly documentKey?: string | (() => string) | undefined;
  /** Browser storage of conversations; default the page's IndexedDB. */
  readonly conversationDatabase?: QuireAiConversationDatabaseOptions | undefined;
  /** Skills offered after `/` in the composer; the same library the document SDK reads them from. */
  readonly skills?: QuireAiSkillLibrary | undefined;
  /** Usable context in tokens, including one model output, until the person chooses another; default the model's suggestion or 400,000. */
  readonly autoCompactWindow?: number | undefined;
  /** Model turns one request may take. */
  readonly maxModelTurns: number;
  /** Consecutive turns without document progress that stop a request; default unlimited within the turn limit. */
  readonly maxIdleTurns?: number | undefined;
  /** Helpers the model may hand parts of a large job to at once, from 2 to 4; none when left out. */
  readonly maxHelpers?: number | undefined;
  /** Product language. */
  readonly locale: AiChatLocale;
  /** Shows developer differences in review cards. */
  readonly diagnostics?: boolean | undefined;
  /** Shows one listed change in the document. */
  readonly locateChange?: AiChatWorkspaceOptions["locateChange"];
  /** Greeting, tasks and templates of an empty conversation. */
  readonly startPage?: AiChatWorkspaceOptions["startPage"];
  /** Presentation and fixed authorization for an editor-owned task. */
  readonly workspaceOptions?: Pick<AiChatWorkspaceOptions, "title" | "composerPlaceholder" | "attachments" | "attachmentRenderer"
    | "fixedAuthorizationMode" | "authorizationPresentation" | "resolveImage" | "references" | "delivery" | "modelPrices" | "projectKey" | "insertAttachment" | "parallelPlanning" | "watchEdits"> | undefined;
  /** Draft offered when the panel first starts with an empty conversation. */
  readonly initialDraft?: string | undefined;
  /** @param error - Connection or panel assembly failure. Reports the failure in the host editor. */
  readonly onError?: ((error: unknown) => void) | undefined;
  /** Layouts the host arranges for the panel; the layout menu shows for two or more. Default the side panel only. */
  readonly layouts?: readonly AiChatLayout[] | undefined;
  /**
   * Asks the host for another layout; it rearranges and reports the layout it took with `update`.
   * @param layout - Requested layout.
   */
  readonly onLayoutChange?: ((layout: AiChatLayout) => void) | undefined;
  /** Hides the panel. */
  readonly onClose: () => void;
  /**
   * Hears when a request starts and when it ends, so the product can set its write policy for the request.
   * @param pending - Whether a request is now running.
   */
  readonly onPendingChange?: ((pending: boolean) => void) | undefined;
}

/** Mounted assistant panel. */
export interface QuireAiDocumentPanel {
  /** Element the host places in its panel. */
  readonly element: HTMLElement;
  /** @param state - Changed product language, and the layout the host now shows. */
  update(state: { readonly operationResult?: AiChatOperationResult | undefined; readonly locale: AiChatLocale; readonly layout?: AiChatLayout | undefined; readonly theme?: QuireKitTheme | undefined }): void;
  /**
   * Sends a request as if the person typed it, for buttons of the host such as confirming a plan: at once when the
   * assistant is idle, queued after the running request otherwise.
   * @param text - Request text, shown in the conversation.
   * @returns Whether it was sent or queued; false when the assistant could not start.
   */
  ask(text: string): Promise<boolean>;
  /**
   * Rebuilds the conversation on the connection `connection` now resolves, after the person changed their models,
   * keeping the open conversation; a running request finishes first.
   */
  reconnect(): void;
  /** Stops the conversation and releases the document SDK. */
  destroy(): void;
}

/** Commands kept when the conversation is hosted by a native view. */
export type QuireAiDocumentSession = Pick<QuireAiDocumentPanel, "ask" | "reconnect" | "destroy">;

/** One resolved document connection for a product with its own SDK and responder assembly. */
export interface QuireAiWorkspaceContext {
  /** Current model catalog and runtime. */
  readonly models: QuireAiModelConnection;
  /** Preferences shared across the product's conversations. */
  readonly storage: Storage;
  /** Open the product's connection editor. */
  readonly settings: QuireAiDocumentPanelOptions["settings"];
  /** @returns Current mode at the time a tool asks to write. */
  getAuthorizationMode(): import("@quirekit/ai-chat/session").AiChatAuthorizationMode;
}

/** Custom workspace factories reuse the same lifetime, reconnect and draft handling as document panels. */
export interface QuireAiWorkspaceSessionOptions extends Pick<QuireAiDocumentPanelOptions,
  "connection" | "settings" | "storage" | "onPendingChange" | "onError" | "initialDraft"> {
  /** @param context - Live model and authorization authority. @returns Controller ports for this document only. */
  createWorkspace(context: QuireAiWorkspaceContext): AiChatWorkspaceOptions;
}
