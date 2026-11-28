import type { OFDBox, OFDPathCommand } from "../../../model";

/** Standard OFD annotation types. */
export type OFDSourceAnnotationType = "Link" | "Path" | "Highlight" | "Stamp" | "Watermark";

/** One filled rectangle of an owned annotation's appearance. */
export interface OFDOwnedAnnotationFill {
  /** Rectangle relative to the annotation's appearance boundary, in millimetres. */
  readonly boundary: OFDBox;
  /** sRGB channels from 0 to 255. */
  readonly color: readonly [number, number, number];
  /** Alpha from 0 to 255. */
  readonly alpha: number;
}

/** One annotation written by a producer that owns every annotation of its subtype. */
export interface OFDOwnedAnnotation {
  /** Native page ID within the document. */
  readonly pageId: string;
  /** Standard type. */
  readonly type: OFDSourceAnnotationType;
  /** Annotation creator. */
  readonly creator: string;
  /** Modification date as `YYYY-MM-DD`. */
  readonly lastModDate: string;
  /** Whether readers show the annotation. */
  readonly visible: boolean;
  /** Whether the annotation is printed. */
  readonly print: boolean;
  /** Plain-text remark. */
  readonly remark?: string;
  /** Named producer parameters, written in key order. */
  readonly parameters?: Readonly<Record<string, string>>;
  /** Page-space appearance boundary. */
  readonly boundary: OFDBox;
  /** Appearance drawn as filled rectangles. */
  readonly fills: readonly OFDOwnedAnnotationFill[];
}

/** Replaces every annotation of one subtype in a document, keeping all other annotations byte for byte. */
export interface OFDSetOwnedAnnotationsChange {
  /** Native structure operation. */
  readonly type: "set-owned-annotations";
  /** Owning Document entry. */
  readonly documentPath: string;
  /** Producer subtype that marks owned annotations. */
  readonly subtype: string;
  /** Complete owned set after the change. */
  readonly annotations: readonly OFDOwnedAnnotation[];
}

/** Facts of one existing annotation, without its appearance. */
export interface OFDSourceAnnotation {
  /** Native page ID. */
  readonly pageId: string;
  /** Annotation ID. */
  readonly id: string;
  /** Declared type. */
  readonly type: string;
  /** Producer subtype. */
  readonly subtype?: string;
  /** Declared creator. */
  readonly creator?: string;
  /** Declared modification date. */
  readonly lastModDate?: string;
  /** Whether readers show it. */
  readonly visible: boolean;
  /** Whether it is printed. */
  readonly print: boolean;
  /** Plain-text remark. */
  readonly remark?: string;
  /** Named parameters. */
  readonly parameters: Readonly<Record<string, string>>;
  /** Appearance boundary, when declared. */
  readonly boundary?: OFDBox;
  /** Whether the annotation may not be changed; the standard default is true. */
  readonly readOnly: boolean;
  /** Whether it keeps its size when the page is zoomed. */
  readonly noZoom: boolean;
  /** Whether it keeps its orientation when the page is rotated. */
  readonly noRotate: boolean;
}

/** A colour with opacity, in sRGB channels from 0 to 255. */
export interface OFDAnnotationColor {
  /** Red, green and blue. */
  readonly color: readonly [number, number, number];
  /** Alpha from 0 (transparent) to 255. */
  readonly alpha: number;
}

/** One path of an annotation appearance. */
export interface OFDAnnotationPath {
  /** Path object boundary relative to the appearance boundary, in millimetres. */
  readonly boundary: OFDBox;
  /** Outline relative to the path boundary. */
  readonly commands: readonly OFDPathCommand[];
  /** Interior colour; absent leaves the path unfilled. */
  readonly fill?: OFDAnnotationColor;
  /** Outline colour and width in millimetres; absent leaves the path unstroked. */
  readonly stroke?: OFDAnnotationColor & { readonly width: number };
  /** Rounded ends and corners, as for ink. */
  readonly round?: boolean;
}

/** One positioned run of text in an annotation appearance. */
export interface OFDAnnotationTextCode {
  /** Characters. */
  readonly text: string;
  /** Baseline start, horizontally, relative to the text boundary. */
  readonly x: number;
  /** Baseline, relative to the text boundary. */
  readonly y: number;
  /** Advances between successive characters, in millimetres. */
  readonly deltaX?: readonly number[];
}

/** Text of an annotation appearance, such as the content of a text annotation. */
export interface OFDAnnotationText {
  /** Text object boundary relative to the appearance boundary, in millimetres. */
  readonly boundary: OFDBox;
  /** ID of a font resource of the document. */
  readonly font: string;
  /** Font size in millimetres. */
  readonly size: number;
  /** Text colour. */
  readonly fill: OFDAnnotationColor;
  /** Positioned runs, usually one per line. */
  readonly codes: readonly OFDAnnotationTextCode[];
}

/** A drawn appearance and the page box it occupies. */
export interface OFDAnnotationAppearance {
  /** Page-space appearance boundary. */
  readonly boundary: OFDBox;
  /** Paths in painting order, drawn below the text. */
  readonly paths: readonly OFDAnnotationPath[];
  /** Text drawn above the paths. */
  readonly texts?: readonly OFDAnnotationText[];
}

/** A new annotation. */
export interface OFDNewAnnotation {
  /** Native page ID within the document. */
  readonly pageId: string;
  /** Standard type. */
  readonly type: OFDSourceAnnotationType;
  /** Producer subtype, such as `Highlight`, `Underline` or `HandWritten`. */
  readonly subtype?: string;
  /** Annotation creator. */
  readonly creator: string;
  /** Modification date as `YYYY-MM-DD`. */
  readonly lastModDate: string;
  /** Whether readers show it; true when absent. */
  readonly visible?: boolean;
  /** Whether it is printed; true when absent. */
  readonly print?: boolean;
  /** Plain-text remark. */
  readonly remark?: string;
  /** Named parameters, written in key order. */
  readonly parameters?: Readonly<Record<string, string>>;
  /** What readers draw. */
  readonly appearance: OFDAnnotationAppearance;
}

/** Changes to one existing annotation; fields left out keep their value, `null` removes an optional one. */
export interface OFDAnnotationUpdate {
  /** Annotation ID. */
  readonly id: string;
  /** New modification date as `YYYY-MM-DD`. */
  readonly lastModDate?: string;
  /** Whether readers show it. */
  readonly visible?: boolean;
  /** Whether it is printed. */
  readonly print?: boolean;
  /** Plain-text remark, or null to remove it. */
  readonly remark?: string | null;
  /** Complete named parameters, or null to remove them. */
  readonly parameters?: Readonly<Record<string, string>> | null;
  /** Replacement appearance. */
  readonly appearance?: OFDAnnotationAppearance;
}

/**
 * Adds, changes and removes annotations of one document; every annotation and file not named stays byte for byte.
 * Changing or removing an annotation marked read-only (the standard default) needs `override`, given when the host
 * decided to let people edit it; such an annotation is then written with `ReadOnly="false"`.
 */
export interface OFDEditAnnotationsChange {
  /** Native structure operation. */
  readonly type: "edit-annotations";
  /** Owning Document entry. */
  readonly documentPath: string;
  /** Annotations to add. */
  readonly add?: readonly OFDNewAnnotation[];
  /** Annotations to change. */
  readonly update?: readonly OFDAnnotationUpdate[];
  /** IDs of annotations to remove. */
  readonly remove?: readonly string[];
  /** Whether read-only annotations may be changed or removed. */
  readonly override?: boolean;
}
