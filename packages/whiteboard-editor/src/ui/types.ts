import type { QuireKitTheme, QuireKitToolbarEntry } from "@quirekit/ui";

/** Presentation and commands for a single active, source-bound whiteboard preview. */
export interface WhiteboardActionsProjection {
  /** Nearest editor language, independent of other editors on the page. */
  readonly locale: string;
  /** Nearest owner's current color scheme. */
  readonly theme: QuireKitTheme;
  /** Localized toolbar name. */
  readonly label: string;
  /** Ordered actions including permission state. */
  readonly items: readonly QuireKitToolbarEntry[];
  /** @param value - Selected action, guarded against stale targets. */
  readonly execute: (value: string) => void;
}
