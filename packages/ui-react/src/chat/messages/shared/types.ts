import type { HTMLAttributes, RefObject } from "react";
import type { QuireKitChatActionDetails } from "@quirekit/ui/shared";

/** Native attributes left after reserving message lifecycle event names. */
export type ChatSurfaceProps = Omit<HTMLAttributes<HTMLElement>, "title" | "children" | "part" | "defaultValue" | "onCopy" | "onChange" | "onSubmit" | "onError">;

/** React patch boundary owning local focus recovery. */
export interface FocusBoundaryProps extends HTMLAttributes<HTMLElement> {
  /** Semantic container. */
  as?: "div" | "article" | "section";
  /** Alternative endpoint when a focused button becomes disabled. */
  disabledTarget?: RefObject<HTMLElement | null>;
}

/** Command notification carrying the nearest stable message and part identities. */
export interface ActionEvent {
  /** Host-owned action request. */
  onAction?: ((details: QuireKitChatActionDetails) => void) | undefined;
}
