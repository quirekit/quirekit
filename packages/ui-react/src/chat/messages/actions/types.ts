import type {
  QuireKitChatBranchChangeDetails, QuireKitChatMessageActionProps, QuireKitChatMessageActionsProps,
  QuireKitChatMessageBranchProps, QuireKitClipboardErrorDetails
} from "@quirekit/ui/shared";
import type { QuireButtonProps } from "../../../button/types";
import type { ActionEvent, ChatSurfaceProps } from "../shared/types";

/** A message command, disabled while busy. */
export interface QuireChatMessageActionProps extends QuireKitChatMessageActionProps,
  Omit<QuireButtonProps, "children" | "disabled" | "busy" | "variant" | "size" | "color"> {
  /** Stable command identity, reported only for enabled controls. */
  onAction?: (id: string) => void;
}

/** Confirmed clipboard outcomes. */
export interface CopyEvents {
  /** Exact plain text was written successfully. */
  onCopy?: (() => void) | undefined;
  /** Rejected clipboard request. */
  onCopyError?: ((details: QuireKitClipboardErrorDetails) => void) | undefined;
}

/** State-filtered message actions and optional copy control. */
export interface QuireChatMessageActionsProps extends QuireKitChatMessageActionsProps, ActionEvent, CopyEvents, ChatSurfaceProps {}

/** Host-owned branch selection. */
export interface QuireChatMessageBranchProps extends QuireKitChatMessageBranchProps, ChatSurfaceProps {
  /** Requested selection with its original message identity. */
  onChange?: ((details: QuireKitChatBranchChangeDetails) => void) | undefined;
}
