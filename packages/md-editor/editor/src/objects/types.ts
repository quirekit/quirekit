import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import type { PreviewEditRequest } from "@quirekit/msfe-markdown-extras";
import type { MdGraphicAdapters } from "../workspace/types";
import type { MdEditorLocale } from "../types";
import type { MsfeEditor, MsfeSourceRange, SourceAnchor } from "@quirekit/msfe-core";

/** Diagrams whose envelope carries a saved PNG and opens a graphical editor. */
export type MdNativeDiagramKind = "mindMap" | "flowchart" | "whiteboard";

/** Source-rendered block previews edited through the host's preview dialog. */
export type MdPreviewKind = "mermaid" | "textDiagram" | "math";

/** Opaque document objects that select as a whole instead of placing a caret. */
export type MdObjectKind = MdNativeDiagramKind | MdPreviewKind | "image" | "dataView";

/** Source identity of a clicked object, resolved from its mounted component root. */
export interface MdObjectHit {
  /** Feature owning the component. */ readonly kind: MdObjectKind;
  /** Complete fence for diagrams, or the inline image syntax. */ readonly range: MsfeSourceRange;
}

/** Saved raster shared by the diagram envelopes. */
export interface MdObjectRaster {
  /** PNG data URL saved with the source; absent when the host stored the image. */ readonly dataUrl?: string | undefined;
  /** Address of the PNG stored by the host. */ readonly url?: string | undefined;
  /** Intrinsic width in CSS pixels. */ readonly width: number;
  /** Intrinsic height in CSS pixels. */ readonly height: number;
}

/** Current object facts read from canonical source when the action bar renders. */
export interface MdObjectFacts {
  /** Visible name: diagram title or optional image title; empty when absent. */ readonly title: string;
  /** Accessible description of the preview. */ readonly alt: string;
  /** Image address for preview, or the diagram's saved PNG; null before any preview exists. */ readonly src: string | null;
  /** Whether the preview sits on white paper (diagrams) rather than transparency. */ readonly paper: boolean;
  /** Download format of {@link MdObjectFacts.src}. */ readonly format: "png" | "svg";
}

/** One selected object, mapped through edits until it is removed or released. */
export interface MdObjectSelection {
  /** Feature owning the component. */ readonly kind: MdObjectKind;
  /** Mapped source range of the object. */ readonly anchor: SourceAnchor;
  /** Mounted component root; replaced when the view remounts the widget. */ element: HTMLElement;
}

/** Client-space frame of the selected object. */
export interface MdObjectRect {
  /** Left edge in CSS pixels. */ readonly left: number;
  /** Top edge in CSS pixels. */ readonly top: number;
  /** Rendered width. */ readonly width: number;
  /** Rendered height. */ readonly height: number;
}

/** One preview gallery entry, shaped for the shared image preview. */
export interface MdObjectGalleryItem {
  /** Kind and source position, unique within the document. */ readonly id: string;
  /** Image address or saved diagram PNG. */ readonly src: string;
  /** Accessible description. */ readonly alt: string;
  /** Optional visible title. */ readonly title?: string;
  /** Paper color under transparent diagram previews. */ readonly background?: string;
}

/** A text diagram outside the viewport that the gallery renders on demand. */
export interface MdPendingDiagram {
  /** Gallery item to update. */ readonly id: string;
  /** Text diagram grammar. */ readonly language: string;
  /** Diagram body without fences. */ readonly text: string;
}

/** Document-ordered gallery opened at one object. */
export interface MdObjectGallery {
  /** Every previewable image and diagram. */ readonly items: readonly MdObjectGalleryItem[];
  /** Index of the object that opened the preview. */ readonly index: number;
  /** Placeholders still waiting for a render. */ readonly pending: readonly MdPendingDiagram[];
}

/** Host inputs for the object selection controller. */
export interface MdObjectSelectionOptions {
  /** Mounted source owner. */ readonly editor: MsfeEditor;
  /** Overlay host whose action bar and preview keep the selection alive. */ readonly overlay: () => HTMLElement | undefined;
  /** Publish the latest frame or release. */ readonly changed: () => void;
  /** Editor-sized document layer that owns the ring and action bar. */ readonly layer: () => HTMLElement | undefined;
  /** @param event - Keyboard request routed from the selected object. */ readonly keydown: (event: KeyboardEvent) => void;
  /** Double-click on a selected image. */ readonly activate: () => void;
  /** @param root - Clicked read-only image, which previews directly instead of selecting. @param range - Its source. */
  readonly preview: (root: HTMLElement, range: MsfeSourceRange) => void;
}

/** Reactive selection state shared by the ring, action bar and preview. */
export interface MdObjectSelectionState {
  /** Current object, or null. */ readonly selected: MdObjectSelection | null;
  /** Object frame local to the document layer; null while its widget is unmounted. */ readonly rect: MdObjectRect | null;
  /** Release event listeners, observers and any captured range. */ destroy(): void;
  /** @param focusEditor - Return the caret to the document after releasing. */ clear(focusEditor?: boolean): void;
  /** @param side - Source side to resume editing. @returns Whether the selected object handed focus to a canonical caret. */ moveCaret(side: -1 | 1): boolean;
}

/** Layer-local CSS values with explicit units in both renderers. */
export type MdObjectStyle = { readonly [Key in keyof MdObjectRect]: string };

/** Projection shared by the two native toolbar renderers. */
export interface MdObjectSurface {
  /** Selected object's frame in the scrolling document. */ readonly ring: MdObjectStyle | null;
  /** Sticky bar range including the gap above the selected object. */ readonly dock: MdObjectStyle | null;
  /** Label for keyboard and assistive access. */ readonly label: string;
  /** Permission-aware actions in canonical order. */ readonly items: readonly QuireKitToolbarEntry[];
  /** Preview of all images and diagrams in source order. */ readonly gallery: MdObjectGallery | null;
  /** @param event - Action chosen in the native renderer. */ execute(event: QuireKitToolbarExecuteEvent): void;
  /** @param index - Current gallery item. */ setIndex(index: number): void;
  /** @param open - Gallery visibility. */ closeGallery(open: boolean): void;
  /** @returns Mounted opener, if still available. */ restoreFocus(): HTMLElement | null;
}

/** Adapter for one mounted document. */
export interface MdObjectSurfaceOptions extends Pick<MdObjectSelectionOptions, "editor" | "overlay" | "layer"> {
  /** Product dialog adapters. */ readonly host: MdGraphicAdapters;
  /** @returns Current editor locale. */ locale(): MdEditorLocale;
  /** @param range - Source of the selected image. */ editImage?(range: MsfeSourceRange): void;
  /** @param request - Inline diagram or display math. */ editPreview?(request: PreviewEditRequest): void;
  /** @param surface - Next projection or null upon release. */ publish(surface: MdObjectSurface | null): void;
}

/** Lifetime of a single selection surface. */
export interface MdObjectBinding {
  /** Reproject after a change to the host language or permissions. */ refresh(): void;
  /** Release the captured source and cancel in-flight gallery renders. */ destroy(): void;
}

/** Host image editor returning true when it owns the task. */
export type MdImageEdit = (image: { readonly url: string; readonly alt: string }) => boolean;
