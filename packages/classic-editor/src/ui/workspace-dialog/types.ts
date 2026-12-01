import type { QuireKitDialogLength } from "@quirekit/ui";

/**
 * Workspace size presets: mini, small, medium and large keep a fixed width and height
 * while the body scrolls; auto follows the content; wide is an alias of large.
 */
export type ClassicEditorWorkspaceDialogSize = "mini" | "small" | "medium" | "large" | "auto" | "wide";

/** Public inputs for the shared Classic workspace-dialog recipe. */
export interface ClassicEditorWorkspaceDialogProps {
  /** Whether the controlled workspace is visible. */
  readonly show: boolean;
  /** Product-visible workspace title. */
  readonly title: string;
  /** Optional Classic root that owns the teleport document and focus scope. */
  readonly themeRoot?: HTMLElement | undefined;
  /** Optional explicit theme variables retained for standalone consumers. */
  readonly themeVariables?: Readonly<Record<string, string>> | undefined;
  /** Workspace size preset. */
  readonly size?: ClassicEditorWorkspaceDialogSize;
  /** Custom width overriding the preset; numbers are pixels. */
  readonly width?: QuireKitDialogLength | undefined;
  /** Custom height overriding the preset; auto follows the content up to the viewport. */
  readonly height?: QuireKitDialogLength | "auto" | undefined;
  /** Whether an in-flight workspace task prevents dismissal. */
  readonly busy?: boolean;
  /** Whether clicking the modal mask may request dismissal. */
  readonly maskClosable?: boolean;
  /** Whether Escape may request dismissal. */
  readonly closeOnEsc?: boolean;
  /** Whether to focus the first control; false focuses the modal surface without editing a field. */
  readonly autoFocus?: boolean;
  /** Overlay ownership attributes applied to the visible semantic surface. */
  readonly ownerAttributes?: Readonly<Record<string, string>>;
  /** Optional product class applied to the visible semantic surface. */
  readonly surfaceClass?: string;
  /** Optional feature class applied to the workspace-owned body region. */
  readonly bodyClass?: string;
}

/** Public slots rendered by the shared Classic workspace-dialog recipe. */
export interface ClassicEditorWorkspaceDialogSlots {
  /** Feature-owned navigation, visual stage, results, and actions. */
  readonly default: () => unknown;
}
