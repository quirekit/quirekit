import type { QuireKitDialogLength } from "@quirekit/ui";

/**
 * Dialog size presets: mini, small, medium and large keep a fixed width and height
 * while the body scrolls; auto follows the content.
 */
export type ClassicEditorTaskDialogSize = "mini" | "small" | "medium" | "large" | "auto";

/** Supported semantic tones for one Classic task dialog. */
export type ClassicEditorTaskDialogTone = "default" | "danger";

/** Public inputs for the shared Classic task-dialog recipe. */
export interface ClassicEditorTaskDialogProps {
  /** Whether the controlled dialog is visible. */
  readonly show: boolean;
  /** Product-visible dialog title. */
  readonly title: string;
  /** Classic root that owns the teleport document and focus scope. */
  readonly themeRoot: HTMLElement;
  /** Dialog size preset. */
  readonly size?: ClassicEditorTaskDialogSize;
  /** Custom width overriding the preset; numbers are pixels. */
  readonly width?: QuireKitDialogLength | undefined;
  /** Custom height overriding the preset; auto follows the content up to the viewport. */
  readonly height?: QuireKitDialogLength | "auto" | undefined;
  /** Semantic dialog tone. */
  readonly tone?: ClassicEditorTaskDialogTone;
  /** Whether the dialog surface owns a form submission lifecycle. */
  readonly form?: boolean;
  /** Whether an in-flight task prevents dismiss requests. */
  readonly busy?: boolean;
  /** Whether clicking the modal mask may request dismissal. */
  readonly maskClosable?: boolean;
  /** Whether Escape may request dismissal. */
  readonly closeOnEsc?: boolean;
  /** Whether the component library should move focus into the dialog. */
  readonly autoFocus?: boolean;
  /** Explicit initial field; resolved by the public Dialog after mount. */
  readonly initialFocusEl?: (() => HTMLElement | null) | undefined;
  /** Overlay ownership attributes applied to the visible semantic surface. */
  readonly ownerAttributes?: Readonly<Record<string, string>>;
  /** Optional product class applied to the visible semantic surface. */
  readonly surfaceClass?: string;
  /** Optional task-layout class applied to the scroll-owned body. */
  readonly bodyClass?: string;
}

/** Public slots rendered by the shared Classic task-dialog recipe. */
export interface ClassicEditorTaskDialogSlots {
  /** Task-specific fields, description, and feedback. */
  readonly default: () => unknown;
  /** Optional secondary and primary task actions. */
  readonly actions?: () => unknown;
}
