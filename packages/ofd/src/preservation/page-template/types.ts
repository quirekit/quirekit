import type { OFDBox, OFDMatrix, OFDPathCommand } from "../../model/types";
import type { OFDSourceObjectKind } from "../types";

/** One filled path of a page template, with optional transparency and transform. */
export interface OFDPageTemplatePath {
  /** Positive native drawing ID. */
  readonly id: string;
  /** Template-page bounds in millimetres. */
  readonly boundary: OFDBox;
  /** Commands relative to the boundary origin, starting with a move. */
  readonly commands: readonly OFDPathCommand[];
  /** Opaque six-digit sRGB fill. */
  readonly fill: string;
  /** Opacity from 0 (transparent) to 255 (opaque); opaque when omitted. */
  readonly alpha?: number;
  /** Transform applied within the boundary. */
  readonly ctm?: OFDMatrix;
}

/** A template-page image drawing a document media resource. */
export interface OFDPageTemplateImage {
  /** Positive native drawing ID. */
  readonly id: string;
  /** Template-page bounds in millimetres. */
  readonly boundary: OFDBox;
  /** ID of a document media resource (`MultiMedia`), for example one `set-document-media` added. */
  readonly resourceId: string;
  /** Maps the unit image square into the boundary; stretches the image over the boundary when omitted. */
  readonly ctm?: OFDMatrix;
  /** Opacity from 0 (transparent) to 255 (opaque); opaque when omitted. */
  readonly alpha?: number;
}

/** One template page declared by a document. */
export interface OFDPageTemplate {
  /** Template ID. */
  readonly id: string;
  /** Declared name. */
  readonly name: string | undefined;
  /** Paint order relative to page content. */
  readonly zOrder: "Background" | "Foreground";
  /** Pages that reference it. */
  readonly pages: readonly string[];
}

/** One drawing object inside a template page. */
export interface OFDPageTemplateObject {
  /** ID of the template page holding it. */
  readonly templateId: string;
  /** Declared name of that template page. */
  readonly templateName: string | undefined;
  /** Content entry of that template page. */
  readonly templatePath: string;
  /** Native drawing ID. */
  readonly id: string;
  /** Drawing kind. */
  readonly kind: OFDSourceObjectKind;
}

/**
 * Creates, replaces or removes the template page with a given name, and makes every page of the document, or the
 * listed pages, reference it. Templates of other names, and every other byte, stay as they are.
 */
export interface OFDSetPageTemplateChange {
  /** Native structure operation. */
  readonly type: "set-page-template";
  /** Owning Document entry. */
  readonly documentPath: string;
  /** Unique template name owned by the caller. */
  readonly name: string;
  /** Paint order: below or above page content. */
  readonly zOrder: "Background" | "Foreground";
  /** Template ID; an existing template of this name keeps its own. */
  readonly templateId: string;
  /** Names of templates in the same paint order this one is painted below; others of that order stay under it. */
  readonly below?: readonly string[];
  /** Layer ID inside the template content; required with new content. */
  readonly layerId?: string;
  /**
   * Complete content in paint order, null to remove the template, or omitted to keep the existing content and only
   * add the references pages are missing.
   */
  readonly paths?: readonly OFDPageTemplatePath[] | null;
  /** Images painted above the paths, in order; only together with new content. */
  readonly images?: readonly OFDPageTemplateImage[];
  /** Page paths that reference the template, other pages of the document dropping theirs; every page when omitted. */
  readonly pages?: readonly string[];
}
