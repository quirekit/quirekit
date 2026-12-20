import type {
  QuireKitChatProcessProps, QuireKitChatReasoningPart, QuireKitChatReasoningProps,
  QuireKitChatToolPart, QuireKitChatToolProps
} from "@quirekit/ui/shared";
import type { ReactNode } from "react";
import type { ActionEvent, ChatSurfaceProps } from "../shared/types";

/** A controlled or uncontrolled progress disclosure. */
export interface OpenEvent {
  /** Requested disclosure state. */
  onOpenChange?: ((open: boolean) => void) | undefined;
}

/** A sequence of expandable process steps. */
export interface QuireChatProcessProps extends QuireKitChatProcessProps, OpenEvent, ChatSurfaceProps {
  /** Details retained across toggles. */
  children?: ReactNode;
  /** Critical actions remain outside collapsed content. */
  actions?: ReactNode;
}

/** Layout ownership shared by process groups and individual reasoning or tool steps. */
export interface DisclosureProps extends QuireChatProcessProps {
  /** Use a group indentation policy instead of the single-step one. */
  steps?: boolean;
}

/** Reasoning summary with an optional detail renderer. */
export interface QuireChatReasoningProps extends QuireKitChatReasoningProps, OpenEvent, ActionEvent, ChatSurfaceProps {
  /** Replaces the plain text inside the disclosure. */
  children?: ReactNode | ((context: { part: QuireKitChatReasoningPart }) => ReactNode);
}

/** Custom tool input or output. */
export type ToolRenderer = (context: { part: QuireKitChatToolPart }) => ReactNode;

/** Tool progress, input, output and recovery actions. */
export interface QuireChatToolProps extends QuireKitChatToolProps, OpenEvent, ActionEvent, ChatSurfaceProps {
  /** Custom parameter display. */
  renderInput?: ToolRenderer | undefined;
  /** Custom output display. */
  renderOutput?: ToolRenderer | undefined;
}
