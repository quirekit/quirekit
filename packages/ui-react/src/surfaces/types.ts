import type { QuireKitFloatingPanelProps, QuireKitHtmlSandboxProps, QuireKitHtmlSandboxExpose } from "@quirekit/ui/shared";
import type { HtmlSandboxState, HtmlSandboxDiagnostic } from "@quirekit/html-sandbox";
import type { ComponentPropsWithoutRef, Ref } from "react";

/** Draggable nonmodal surface inside a host element. */
export interface QuireFloatingPanelProps extends QuireKitFloatingPanelProps, Omit<ComponentPropsWithoutRef<"section">, "title" | "onClose"> {
  /** Dismissal requested by Escape or close. */
  onClose?: () => void;
}

/** HTML execution lifecycle and presentation. */
export interface QuireHtmlSandboxProps extends QuireKitHtmlSandboxProps, Omit<ComponentPropsWithoutRef<"section">, "children" | "title" | "onResize"> {
  /** Run and stop commands. */
  ref?: Ref<QuireKitHtmlSandboxExpose>;
  /** Bounded viewport height. */
  onResize?: (height: number) => void;
  /** Execution state. */
  onStateChange?: (state: HtmlSandboxState) => void;
  /** Plain text diagnostic. */
  onDiagnostic?: (entry: HtmlSandboxDiagnostic) => void;
}
