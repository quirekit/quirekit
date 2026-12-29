import type { QuireEditor } from "@quirekit/core";
import type { QuireRect } from "@quirekit/renderer";
import type { QuireKitTheme } from "@quirekit/ui";
import type {
  ClassicEditorLocale,
  ClassicEditorResolvedFeatures,
  ClassicEditorViewBackend
} from "./base";
import type { ClassicEditorInstance } from "./runtime";
import type { ClassicEditorBehaviorTrigger } from "./behaviors";
import type { ClassicEditorUiController } from "./ui";

import type { ClassicEditorBlockInsertionTarget } from "./contributions/insert";

/** One sheet in client CSS pixels. */
export interface ClassicEditorPaperSheet extends QuireRect {
  /** Zero-based place among the sheets of the document. */
  readonly pageIndex: number;
}

/** Positions of the document that a sheet shows. */
export interface ClassicEditorPaperRange {
  /** First position. */
  readonly from: number;
  /** Last position; the next sheet may begin at it, or before it where a table row goes on. */
  readonly to: number;
}

/** One sheet with the text on it. */
export interface ClassicEditorPaperPage extends ClassicEditorPaperSheet {
  /** Body text on the sheet. */
  readonly range: ClassicEditorPaperRange;
  /** Text of the footnotes and endnotes on it. */
  readonly noteRanges: readonly ClassicEditorPaperRange[];
}

/** Sheets of the mounted document at the current reading zoom, including those not painted. */
export interface ClassicEditorPaperGeometry {
  /** @param x - Client abscissa. @param y - Client ordinate. @returns Whether the point is on paper, including margins. */
  containsPagePoint?: (x: number, y: number) => boolean;
  /**
   * Reads the sheet at a height of the window.
   * @param clientY - Ordinate in client CSS pixels; offscreen positions are allowed.
   * @returns Sheet in client CSS pixels, or undefined between sheets and before the first layout.
   */
  readPageRect(clientY: number): ClassicEditorPaperSheet | undefined;
  /**
   * Reads all sheets from the last layout, without realizing their contents.
   * @returns Sheets from the top down in client CSS pixels; empty before the first layout and without pagination.
   */
  readPages?: () => readonly ClassicEditorPaperPage[];
  /**
   * Reports that sheets or positions on them moved relative to the scrolled content. Zoom changes no
   * element size that a ResizeObserver could see, so companions measure again from here. Scrolling is not reported.
   * @param listener - Called after the new geometry is in the DOM.
   * @returns Stops the reports.
   */
  subscribe(listener: () => void): () => void;
}

/** Context supplied while a mounted product renders contributions. */
export interface ClassicEditorRenderContext {
  /** Ephemeral target supplied only to captured block insertion presenters. */
  readonly blockInsertion?: ClassicEditorBlockInsertionTarget;
  /** Product instance that owns the contribution. */
  readonly instance: ClassicEditorInstance;
  /** Mounted Core editor. */
  readonly editor: QuireEditor;
  /** Product root element. */
  readonly root: HTMLElement;
  /** Stable shell-owned host for companion controls beside the ruler; absent in headless/custom shells. */
  readonly workspaceToolbarHost?: HTMLElement | undefined;
  /** Sheets of the mounted document; absent in headless/custom shells. */
  readonly paper?: ClassicEditorPaperGeometry | undefined;
  /** Document used to create contribution DOM. */
  readonly ownerDocument: Document;
  /** Immutable current instance theme. */
  readonly theme: QuireKitTheme;
  /** Resolved product feature switches. */
  readonly features: ClassicEditorResolvedFeatures;
  /** Resolved product-interface locale. */
  readonly locale: ClassicEditorLocale;
  /** Active rendering backend. */
  readonly backend: ClassicEditorViewBackend;
  /** Typed authority for non-document product UI state. */
  readonly ui: ClassicEditorUiController;
}

/** Context supplied to product behavior handlers. */
export interface ClassicEditorBehaviorContext extends ClassicEditorRenderContext {
  /** Optional caller payload. */
  readonly payload: unknown;
  /** Normalized behavior invocation source. */
  readonly trigger: ClassicEditorBehaviorTrigger;
}


/** Lifecycle context supplied to Classic Editor plugins. */
export interface ClassicEditorHookContext {
  /** Product instance that owns the lifecycle. */
  readonly instance: ClassicEditorInstance;
  /** Core editor while mounted, otherwise undefined. */
  readonly editor: QuireEditor | undefined;
  /** Product root while mounted, otherwise undefined. */
  readonly root: HTMLElement | undefined;
  /** Resolved feature switches. */
  readonly features: ClassicEditorResolvedFeatures;
  /** Resolved product-interface locale. */
  readonly locale: ClassicEditorLocale;
  /** Active rendering backend. */
  readonly backend: ClassicEditorViewBackend;
}
