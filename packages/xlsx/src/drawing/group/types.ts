import type { ChartPreview } from "@quirekit/chart";
import type { WorkbookDrawingAnchor, WorkbookDrawingGroupRef, WorkbookDrawingPicture, WorkbookFloatingShape } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import type { XlsxImageAssetReader } from "../../image/types";
import type { PackageRelationship } from "../../opc/types";
import type { XlsxDrawingLayout, XlsxDrawingRect } from "../placement/types";
import type { XlsxWorksheetShapeTheme } from "../shapes/types";

/** Native or projected rectangle in the current coordinate space. */
export interface XlsxGroupRect {
  /** Left coordinate. */ readonly x: number;
  /** Top coordinate. */ readonly y: number;
  /** Horizontal extent. */ readonly width: number;
  /** Vertical extent. */ readonly height: number;
}

/** Affine transform in canvas argument order, without a dependency on a browser environment. */
export type XlsxGroupMatrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

/** Placement relative to the root group's unscaled CSS pixels. */
export interface XlsxGroupMemberFrame {
  /** Width at which to lay out the member's content. */ readonly width: number;
  /** Height at which to lay out the member's content. */ readonly height: number;
  /** Maps a point in the member into the root group. */ readonly transform: XlsxGroupMatrix;
}

/** Previewable object in the native group, after resolving its ancestors' transforms. */
export type XlsxGroupMember = XlsxGroupMemberFrame & (
  | { readonly kind: "picture"; readonly picture: WorkbookDrawingPicture }
  | { readonly kind: "shape"; readonly shape: WorkbookFloatingShape }
  | { readonly kind: "chart"; readonly preview: Omit<ChartPreview, "extent"> }
);

/** Source drawing group with its original workbook coordinates and retained paint order. */
export interface XlsxDrawingGroup {
  /** Human-readable name in the original drawing part. */ readonly name: string;
  /** Group frame before the native transform. */ readonly anchor: WorkbookDrawingAnchor;
  /** Position of this group among top-level drawing anchors. */ readonly order: number;
  /** Native frame width in CSS pixels. */ readonly width: number;
  /** Native frame height in CSS pixels. */ readonly height: number;
  /** Draw from the first member in the back to the last member in front. */ readonly members: readonly XlsxGroupMember[];
}

/** Worksheet-local services for resolving the original drawing's members. */
export interface XlsxGroupReadOptions {
  /** Worksheet identity for the group's anchor. */ readonly sheetId: string;
  /** Native default and authored dimensions. */ readonly layout: XlsxDrawingLayout;
  /** Native shape fill, stroke, and text references. */ readonly shapeTheme: XlsxWorksheetShapeTheme;
  /** Embedded media references from the same drawing part. */ readonly relationships: ReadonlyMap<string, PackageRelationship>;
  /** Shared bounded image cache. */ readonly image: XlsxImageAssetReader;
  /** @param frame - Original chart member. @returns The shared chart preview, if it can be resolved. */
  readonly chart: (frame: Element) => Omit<ChartPreview, "extent"> | undefined;
}
/** Native XML and placement of a member in its worksheet coordinate plane. */
export interface XlsxDrawingGroupXmlMember {
  /** Group hierarchy from the outermost node to the immediate parent. */
  readonly path: readonly WorkbookDrawingGroupRef[];
  /** Local DrawingML shape or picture without a worksheet anchor. */
  readonly xml: string;
  /** Unrotated placement in absolute native units. */
  readonly frame: XlsxDrawingRect;
}

/** An editable native leaf with its transformed workbook placement. */
export interface XlsxEditableGroupMember {
  /** Original shape, connector or picture. */
  readonly object: Element;
  /** Placement before the individual object's rotation. */
  readonly anchor: WorkbookDrawingAnchor;
  /** Clockwise worksheet angle after applying the ancestors and the member's original angle. */
  readonly rotation: number;
  /** Whether the ancestors add a left-to-right reflection in the member's local frame. */
  readonly mirrored: boolean;
  /** Ordered ancestry in the editable hierarchy. */
  readonly groupPath: readonly WorkbookDrawingGroupRef[];
}
