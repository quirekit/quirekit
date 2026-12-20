import type {
  QuireKitChatAttachmentActionDetails, QuireKitChatBranchChangeDetails, QuireKitChatConfirmationDecisionDetails,
  QuireKitChatCustomPart, QuireKitChatMessageActionsSlotContext, QuireKitChatMessageListCopyDetails,
  QuireKitChatMessageListCopyErrorDetails, QuireKitChatMessageListHandle, QuireKitChatMessageListItemContext,
  QuireKitChatMessageListProps, QuireKitChatMessagePartProps, QuireKitChatMessageProps,
  QuireKitChatQuestionDraftDetails, QuireKitChatQuestionOpenPartDetails, QuireKitChatQuestionSubmitPartDetails,
  QuireKitChatReasoningPart, QuireKitChatSourceNavigateDetails, QuireKitChatTextPart
} from "@quirekit/ui/shared";
import type { ReactNode, Ref } from "react";
import type { CopyEvents } from "../actions/types";
import type { OpenEvent, ToolRenderer } from "../process/types";
import type { ActionEvent, ChatSurfaceProps } from "../shared/types";

/** Renderers and host requests propagated through the list, message and individual part. */
export interface ChatPartBindings extends ActionEvent {
  /** A trusted plain text or Markdown renderer. */
  renderText?: ((context: { part: QuireKitChatTextPart }) => ReactNode) | undefined;
  /** Custom reasoning body, preserving the disclosure. */
  renderReasoning?: ((context: { part: QuireKitChatReasoningPart }) => ReactNode) | undefined;
  /** Custom tool input display. */
  renderToolInput?: ToolRenderer | undefined;
  /** Custom tool result display. */
  renderToolOutput?: ToolRenderer | undefined;
  /** Extension content with a text fallback when omitted. */
  renderCustom?: ((context: { part: QuireKitChatCustomPart }) => ReactNode) | undefined;
  /** Attachment command with stable part and message identities. */
  onAttachmentAction?: ((details: QuireKitChatAttachmentActionDetails) => void) | undefined;
  /** Host navigation to a cited resource. */
  onSourceNavigate?: ((details: QuireKitChatSourceNavigateDetails) => void) | undefined;
  /** Request a decision on a host operation. */
  onConfirmationDecision?: ((details: QuireKitChatConfirmationDecisionDetails) => void) | undefined;
  /** Latest unsent question answers. */
  onQuestionDraftChange?: ((details: QuireKitChatQuestionDraftDetails) => void) | undefined;
  /** Open an external question form. */
  onQuestionOpen?: ((details: QuireKitChatQuestionOpenPartDetails) => void) | undefined;
  /** Request submission of validated answer values. */
  onQuestionSubmit?: ((details: QuireKitChatQuestionSubmitPartDetails) => void) | undefined;
}

/** One stable message part. */
export interface QuireChatMessagePartProps extends QuireKitChatMessagePartProps, ChatPartBindings, OpenEvent, ChatSurfaceProps {}

/** Shared branch change request for messages inside or outside a list. */
interface BranchEvent {
  /** Host decides which branch to show. */
  onBranchChange?: ((details: QuireKitChatBranchChangeDetails) => void) | undefined;
}

/** One authored message containing structured parts or custom content. */
export interface QuireChatMessageProps extends QuireKitChatMessageProps, ChatPartBindings, CopyEvents, BranchEvent, ChatSurfaceProps {
  /** Replaces structured parts when supplied. */
  children?: ReactNode;
  /** Avatar shown with the visible header. */
  avatar?: ReactNode;
  /** Custom header, retaining the accessible author name. */
  header?: ReactNode;
  /** Custom status feedback. */
  status?: ReactNode;
  /** Replaces the default footer actions. */
  renderActions?: (context: QuireKitChatMessageActionsSlotContext) => ReactNode;
}

/** Public access to conversation positioning without replacing the native viewport. */
export type QuireChatMessageListHandle = QuireKitChatMessageListHandle;

/** A single conversation viewport, without data fetching or persistence. */
export interface QuireChatMessageListProps extends QuireKitChatMessageListProps, ChatPartBindings, BranchEvent, ChatSurfaceProps {
  /** Jump to latest or to a specific stable message. */
  ref?: Ref<QuireChatMessageListHandle>;
  /** Optional placeholder instead of localized empty text. */
  empty?: ReactNode;
  /** Host renderer inside the retained list-item wrapper. */
  renderMessage?: (context: QuireKitChatMessageListItemContext) => ReactNode;
  /** Request a previous page. */
  onLoadOlder?: () => void;
  /** Transition between history reading and live following. */
  onFollowingChange?: (following: boolean) => void;
  /** Successful clipboard write with message identity. */
  onCopy?: (details: QuireKitChatMessageListCopyDetails) => void;
  /** Clipboard write failure with message identity. */
  onCopyError?: (details: QuireKitChatMessageListCopyErrorDetails) => void;
}

/** Stable child boundary for scrolling and streaming updates. */
export interface MessageRowProps extends QuireKitChatMessageListItemContext, ChatPartBindings, BranchEvent {
  /** Registration map shared with the viewport owner. */
  nodes: Map<string, HTMLElement>;
  /** Optional complete message renderer. */
  renderMessage: QuireChatMessageListProps["renderMessage"];
  /** Success callback for the current message. */
  onCopy: QuireChatMessageListProps["onCopy"];
  /** Failure callback for the current message. */
  onCopyError: QuireChatMessageListProps["onCopyError"];
}
