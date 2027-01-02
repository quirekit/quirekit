import type { QuireDocumentChange } from "@quirekit/ai-runtime";
import type { AiChatLayout, AiChatThinkingLevel, AiChatWorkspaceOptions, AiChatController, AiChatModelDescriptor, AiChatAuthorizationMode, AiChatReview, AiChatReviewOutcome } from "@quirekit/ai-chat/session";
import type { ReactNode, Ref } from "react";

/** Host-owned chat. Use a distinct controller per document. */
export interface AiChatWorkspaceProps {
  /** Host UI anchored to the corresponding operation in the transcript. */
  readonly operationResult?: import("@quirekit/ai-chat/session").AiChatOperationResult | undefined;
  /** Owns the interaction, tools, drafts and approval decisions. */ controller: AiChatController;
  /** Interface language. */ locale?: string;
  /** Dismiss a document-bound conversation through its host. */ onClose?: () => void;
  /** Current position of the workspace. */ layout?: AiChatLayout | undefined;
  /** Whole start page (default) or only the message box before the first message. */
  startView?: import("@quirekit/ai-chat/session").AiChatStartView | undefined;
  /** Layouts supported by the application. */ layouts?: readonly AiChatLayout[] | undefined;
  /** Request a new host layout. */ onLayoutChange?: ((layout: AiChatLayout) => void) | undefined;
  /** Welcome content before the first turn. */ welcome?: ReactNode;
  /** Contextual document actions available before and during a conversation. */ suggestions?: ReactNode;
  /** The assistant's portrait before the title; phones show the back button there. */ avatar?: ReactNode;
  /** Render a structured answer that explicitly carries its content in detail. */ renderDetail?: (data: unknown) => ReactNode;
  /** Host renderers for document-specific message parts. */ renderCustom?: (name: string, data: unknown) => ReactNode;
}

/** A model selection that never exposes credentials. */
export interface AiChatModelSelectProps {
  /** Open the model search directly, for instance after a recoverable failure. */
  menuRef?: Ref<{ open(): void }> | undefined;
  /** Lock changes while a turn is running. */ disabled?: boolean;
  /** Favorites ordered by the user. */ pinned?: readonly string[];
  /** Current reasoning setting if the chosen model supports it. */ thinkingLevel?: AiChatThinkingLevel | undefined;
  /** Set the active model's reasoning level. */ onThinking?: (level: AiChatThinkingLevel) => void;
  /** Add or remove one favorite. */ onPin?: (id: string, pinned: boolean) => void;
  /** Available models. */ models: readonly AiChatModelDescriptor[];
  /** Active provider model id. */ value: string;
  /** Host selection. */ onChange: (id: string) => void;
}

/** Explicit host authorization mode selection. */
export interface AiChatAuthorizationSelectProps {
  /** Lock changes while a turn is running. */ disabled?: boolean;
  /** Editor-specific names and descriptions. */ presentation?: AiChatWorkspaceOptions["authorizationPresentation"];
  /** Current user choice. */ value: AiChatAuthorizationMode;
  /** Propagated to the session's authorization policy. */ onChange: (mode: AiChatAuthorizationMode) => void;
}

/** Pending or settled review, owned by a specific message. */
export interface AiChatDocumentReviewProps {
  /** Persisted candidate. */ review: AiChatReview;
  /** Why the review closed without its usual result, when it did. */ outcome?: AiChatReviewOutcome | undefined;
  /** Show raw diagnostic views only when the host opts in. */ diagnostics?: boolean | undefined;
  /** Request a location in this document, without navigating to a different document. */ onLocate?: ((change: QuireDocumentChange) => void) | undefined;
  /** Add a retry request to the draft after a stale or stopped edit. */ onRedo?: (() => void) | undefined;
  /** Lend a local object thumbnail for the duration of the review. */ resolveImage?: AiChatWorkspaceOptions["resolveImage"];
  /** Decision goes through the controller, never directly to a document. */ onDecide: AiChatController["decidePreview"];
}

/** Controlled document assistant. */
export interface AiChatPanelProps extends AiChatWorkspaceProps {
  /** Open in the active editor. */ open: boolean;
  /** Dismiss the view without ending the conversation. */ onClose: () => void;
}
