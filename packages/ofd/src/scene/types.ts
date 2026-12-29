import type {
  OFDBox,
  OFDMatrix,
  OFDPathCommand,
  OFDTextCode,
  OFDCharacterGlyphTransform
} from "../model/types";
import type { OFDActionArea } from "../action/types";
import type { OFDSourceDestination } from "../preservation/navigation/types";

/** A lazy media reference. The reader never dereferences external locations. */
export interface OFDSceneMedia {
  /** Owning document part, since resource IDs are document-local. */
  readonly documentPath: string;
  /** Canonical multimedia ID. */
  readonly resourceId: string;
  /** Actual member name, resolved against the resource file's BaseLoc. */
  readonly path: string;
  /** Optional producer format hint, not a trusted MIME type. */
  readonly format?: string;
}

/** Playback instructions in GB/T 33190 tables 57–59. */
export type OFDSceneMediaAction = OFDSceneMedia & (
  | { readonly type: "sound"; readonly volume: number; readonly repeat: boolean; readonly synchronous: boolean }
  | { readonly type: "movie"; readonly operator: "Play" | "Stop" | "Pause" | "Resume" }
);

/** A native action interpreted in its owning document; only clicks use activation regions. */
export type OFDSceneClickAction = (
  | OFDSceneMediaAction
  | { readonly type: "goto"; readonly destination: OFDSourceDestination }
  | { readonly type: "uri"; readonly uri: string; readonly base?: string }
  | { readonly type: "goto-attachment"; readonly documentPath: string; readonly attachmentId: string; readonly newWindow: boolean }
) & {
  /** Explicit object-space activation areas. Omitted actions use the graphic's outer box. */
  readonly region?: readonly OFDActionArea[];
};

/** Resource bytes copied for one scene interpretation. */
export interface OFDSceneFont {
  /** Scoped resource identifier. */
  readonly id: string;
  /** Declared font family. */
  readonly name: string;
  /** Independent embedded font bytes when available. */
  readonly data?: Uint8Array;
  /** Declared family (`FamilyName`), a further name to look for among the host's fonts. */
  readonly family?: string;
  /** Whether the font declares itself serif (`Serif`), choosing the generic fallback. */
  readonly serif?: boolean;
  /** Font file the resource names but the package lacks; the text is then shown in a host font. */
  readonly missingFile?: string;
}

/** Resolved fill and stroke properties in OFD millimetres. */
export interface OFDScenePaint {
  /** CSS colour for a filled shape, or none. */
  readonly fill: string;
  /** CSS colour for a stroked shape, or none. */
  readonly stroke: string;
  /** Stroke width before the local transform. */
  readonly lineWidth: number;
  /** Optional stroke displacement sequence. */
  readonly dash: readonly number[];
  /** Dash displacement. */
  readonly dashOffset: number;
  /** Stroke endpoint shape. */
  readonly cap: "butt" | "round" | "square";
  /** Stroke corner shape. */
  readonly join: "miter" | "round" | "bevel";
  /** Stroke corner cutoff. */
  readonly miterLimit: number;
  /** Filled-path winding rule. */
  readonly fillRule: "nonzero" | "evenodd";
  /** Whole-object opacity. */
  readonly opacity: number;
  /** How the object composites with what is drawn below it, as a CSS `mix-blend-mode`; absent is normal. */
  readonly blendMode?: OFDSceneBlendMode;
  /** Tiled fill, such as a watermark repeated over the page; `fill` is then `none`. */
  readonly fillPattern?: OFDScenePattern;
  /** Axial or radial gradient fill; `fill` is then `none`. */
  readonly fillShading?: OFDSceneShading;
  /** Axial or radial gradient stroke; `stroke` is then `none`. */
  readonly strokeShading?: OFDSceneShading;
  /** Triangulated fill in boundary space, independent of the shape CTM. */
  readonly fillMesh?: OFDSceneMesh;
  /** Triangulated outline in the same space as the fill. */
  readonly strokeMesh?: OFDSceneMesh;
}

/** Display red, green, blue and straight alpha channels in 0..255. */
export type OFDMeshColor = readonly [number, number, number, number];

/** One vertex, in millimetres relative to the object's boundary origin. */
export interface OFDMeshPoint {
  /** Horizontal coordinate. */
  readonly x: number;
  /** Vertical coordinate. */
  readonly y: number;
  /** Resolved basic colour, including the colour declaration's alpha. */
  readonly color: OFDMeshColor;
  /** Free-form edge flag if written, independent of the resolved triangles. */
  readonly edgeFlag?: number;
}

/** Resolved Gouraud or lattice mesh. Original OFD declarations remain untouched. */
export interface OFDSceneMesh {
  /** Original element name, including the two spellings in table 26 and appendix A. */
  readonly sourceName: "GouraudShd" | "LaGouraudShd" | "LaGourandShd";
  /** Control points in document order. */
  readonly points: readonly OFDMeshPoint[];
  /** Ordered triples of zero-based indices into points. */
  readonly triangles: readonly (readonly [number, number, number])[];
  /** Number of control points per row of a lattice. */
  readonly verticesPerRow?: number;
  /** Whether to paint the area outside the triangles. */
  readonly extend: boolean;
  /** Explicit background colour, effective only with extension enabled. */
  readonly backColor?: OFDMeshColor;
}

/** One colour of a gradient at a position along its axis. */
export interface OFDSceneShadingStop {
  /** Position from the start (0) to the end (1) of the gradient. */
  readonly offset: number;
  /** CSS colour with channel alpha. */
  readonly color: string;
}

/**
 * An axial or radial gradient. Points and radii are in the object's boundary space, which the object's `CTM` does not
 * transform; repeating and reflecting gradients are already unrolled into `stops`.
 */
export interface OFDSceneShading {
  /** Gradient kind. */
  readonly kind: "axial" | "radial";
  /** Start point, or the start circle's centre. */
  readonly start: { readonly x: number; readonly y: number };
  /** End point, or the end circle's centre. */
  readonly end: { readonly x: number; readonly y: number };
  /** Start circle radius; 0 for axial gradients. */
  readonly startRadius: number;
  /** End circle radius; 0 for axial gradients. */
  readonly endRadius: number;
  /** Ellipse eccentricity in [0, 1); 0 draws circles. */
  readonly eccentricity: number;
  /** Ellipse major-axis angle in degrees from the x axis. */
  readonly angle: number;
  /** Colours in ascending offset order. */
  readonly stops: readonly OFDSceneShadingStop[];
  /** Whether the start colour continues before the start. */
  readonly extendStart: boolean;
  /** Whether the end colour continues after the end. */
  readonly extendEnd: boolean;
}

/** A pattern fill: one cell's graphics tiled at fixed steps. */
export interface OFDScenePattern {
  /** Cell width and height, in millimetres of the pattern space. */
  readonly width: number;
  /** Cell height. */
  readonly height: number;
  /** Horizontal step between cells. */
  readonly xStep: number;
  /** Vertical step between cells. */
  readonly yStep: number;
  /** Pattern space placed in the space it is relative to. */
  readonly ctm: OFDMatrix;
  /** Whether the pattern space starts at the page origin or at the filled object's origin. */
  readonly relativeTo: "page" | "object";
  /** Graphics of one cell, in cell coordinates. */
  readonly children: readonly OFDSceneGraphic[];
}

/** Blend modes OFD producers write, such as a highlight drawn `Darken`, in CSS `mix-blend-mode` names. */
export type OFDSceneBlendMode =
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity";

/** One filled path area within a clip. */
export interface OFDSceneClipArea {
  /** Area-local origin and clipping extent. */
  readonly boundary: OFDBox;
  /** Transform relative to the owning object origin. */
  readonly ctm: OFDMatrix;
  /** Filled path contour. */
  readonly commands: readonly OFDPathCommand[];
  /** Filled-path winding rule. */
  readonly fillRule: "nonzero" | "evenodd";
  /** Whether the path's interior belongs to the clip; absent means it does. */
  readonly fill?: boolean;
  /** Stroke whose outline belongs to the clip, for a path stroked in the clip. */
  readonly stroke?: OFDSceneClipStroke;
  /** The clip path's own transform, applied before its boundary placement; absent is identity. */
  readonly pathCtm?: OFDMatrix;
  /** Text whose glyphs form the clip; `commands` is then empty and `boundary` is the text's. */
  readonly text?: OFDSceneText;
}

/** Stroke geometry of a stroked clip path, in the path's coordinates. */
export interface OFDSceneClipStroke {
  /** Stroke width. */
  readonly lineWidth: number;
  /** Dash lengths; empty is solid. */
  readonly dash: readonly number[];
  /** Dash displacement. */
  readonly dashOffset: number;
  /** Endpoint shape. */
  readonly cap: "butt" | "round" | "square";
  /** Corner shape. */
  readonly join: "miter" | "round" | "bevel";
  /** Corner cutoff. */
  readonly miterLimit: number;
}

/** Union of clip areas, intersected with other clips. */
export interface OFDSceneClip {
  /** Whether the object's CTM also transforms this clip. */
  readonly transformed: boolean;
  /** Unioned path regions. */
  readonly areas: readonly OFDSceneClipArea[];
}

/** Common placement shared by all scene graphics. */
export interface OFDSceneGraphicBase {
  /** Supported native click actions in source order, independent of editing semantics. */
  readonly clickActions?: readonly OFDSceneClickAction[];
  /** Template owning this appearance, when it is repeated page content. */
  readonly template?: {
    /** Document-scoped template identity. */
    readonly id: string;
    /** Native drawing within that template, without an editable physical-page key. */
    readonly objectId?: string;
    /** Producer-declared template name. */
    readonly name?: string;
  };
  /** Source object key when this is an editable page object. */
  readonly key?: string;
  /** Signature appearance this graphic draws, when it comes from a `StampAnnot`. */
  readonly stamp?: OFDSceneStampOrigin;
  /** Object origin and implicit clipping rectangle. */
  readonly boundary: OFDBox;
  /** Effective local affine transform. */
  readonly ctm: OFDMatrix;
  /** Resolved drawing style. */
  readonly paint: OFDScenePaint;
  /** Additional object-space clip intersections. */
  readonly clips: readonly OFDSceneClip[];
}

/** The `StampAnnot` a protected signature appearance comes from. */
export interface OFDSceneStampOrigin {
  /** Package path of the signature description. */
  readonly signaturePath: string;
  /** `StampAnnot` ID within that description. */
  readonly id: string;
  /** The embedded OFD reader reported a problem with this appearance, independently of its parent page. */
  readonly appearanceHasDiagnostics?: boolean;
}

/** Vector path in a fixed-layout scene. */
export interface OFDScenePath extends OFDSceneGraphicBase {
  /** Primitive discriminator. */
  readonly kind: "path";
  /** Original-equivalent geometric operations. */
  readonly commands: readonly OFDPathCommand[];
}

/** Explicitly positioned text in a fixed-layout scene. */
export interface OFDSceneText extends OFDSceneGraphicBase {
  /** Requested native text weight, defaulting to 400. */
  readonly weight?: number;
  /** Requested native italic posture. */
  readonly italic?: boolean;
  /** Primitive discriminator. */
  readonly kind: "text";
  /** Referenced embedded or logical font. */
  readonly font: OFDSceneFont;
  /** Font size in millimetres. */
  readonly size: number;
  /** Character placements before glyph mapping. */
  readonly codes: readonly OFDTextCode[];
  /** Source character-to-glyph mappings. */
  readonly glyphTransforms: readonly OFDCharacterGlyphTransform[];
  /** Horizontal glyph scale. */
  readonly horizontalScale: number;
  /** Clockwise individual character direction. */
  readonly charDirection: number;
  /** Declared reading angle in degrees when present in the source. */
  readonly readDirection?: number;
}

/** Exact outline-ink evidence for a supported upright scene text object. */
export interface OFDSceneTextOutline {
  /** Glyph outline bounds in the object's local millimetres. */
  readonly bounds: OFDBox;
  /** Resolved glyph ID for each Unicode scalar, in TextCode order. */
  readonly glyphIds: readonly number[];
}

/** Embedded raster image in a fixed-layout scene. */
export interface OFDSceneImage extends OFDSceneGraphicBase {
  /** Primitive discriminator. */
  readonly kind: "image";
  /** Independently owned PNG or JPEG bytes. */
  readonly data: Uint8Array;
  /** Verified raster container type. */
  readonly mime: "image/png" | "image/jpeg";
  /** Image whose luminance masks this image (`ImageMask`), drawn over the same unit square. */
  readonly mask?: { readonly data: Uint8Array; readonly mime: "image/png" | "image/jpeg" };
  /** Border drawn inside the boundary, in boundary millimetres. */
  readonly border?: OFDSceneImageBorder;
}

/** Border of an image object (`Border`), in boundary millimetres. */
export interface OFDSceneImageBorder {
  /** Line width. */
  readonly lineWidth: number;
  /** CSS colour with channel alpha. */
  readonly color: string;
  /** Horizontal corner radius. */
  readonly horizontalRadius: number;
  /** Vertical corner radius. */
  readonly verticalRadius: number;
  /** Dash lengths; empty is solid. */
  readonly dash: readonly number[];
  /** Dash displacement. */
  readonly dashOffset: number;
}

/** Reusable graphic content placed through the containing object's CTM. */
export interface OFDSceneGroup extends OFDSceneGraphicBase {
  /** Primitive discriminator. */
  readonly kind: "group";
  /** Resource-local graphics in paint order. */
  readonly children: readonly OFDSceneGraphic[];
  /** Standard page annotation this group draws, when it is an annotation appearance. */
  readonly annotation?: OFDSceneAnnotation;
}

/** Read-only facts of one standard page annotation drawn above the page content. */
export interface OFDSceneAnnotation {
  /** Annotation `ID` in the page annotation file. */
  readonly id: string;
  /** Standard type, such as `Link`, `Path`, `Highlight`, `Stamp` or `Watermark`. */
  readonly type: string;
  /** Producer-defined subtype. */
  readonly subtype?: string;
  /** Annotation creator. */
  readonly creator?: string;
  /** Plain-text remark. */
  readonly remark?: string;
  /** Whether the appearance is printed; the standard default is true. */
  readonly print: boolean;
  /** Whether the appearance keeps its size when the page is zoomed. */
  readonly noZoom: boolean;
  /** Whether the appearance keeps its direction when the page is rotated. */
  readonly noRotate: boolean;
}

/** A retained location for content whose preview needs another capability. */
export interface OFDSceneUnsupported extends OFDSceneGraphicBase {
  /** Primitive discriminator. */
  readonly kind: "unsupported";
  /** Human-readable preview limitation. */
  readonly reason: string;
}

/** Fixed-layout drawing primitives with resolved resource references. */
export type OFDSceneGraphic =
  | OFDScenePath
  | OFDSceneText
  | OFDSceneImage
  | OFDSceneGroup
  | OFDSceneUnsupported;

/** A diagnostic attached to a precise page or source object. */
export interface OFDSceneDiagnostic {
  /** Identifies editor-only notices and host-font selection independently of their displayed wording. */
  readonly code?: "anonymous-object" | "host-font";
  /** Owning page entry. */
  readonly pagePath: string;
  /** Optional editable object identity. */
  readonly key?: string;
  /** Reason this preview needs an additional capability. */
  readonly message: string;
}

/** A resolved physical page in source order. */
export interface OFDScenePage {
  /** Ordered DO targets, published once on the owning document's first physical page. */
  readonly documentActions?: readonly OFDSceneClickAction[];
  /** Ordered PO targets when this physical page becomes active. */
  readonly pageActions?: readonly OFDSceneClickAction[];
  /** Original page entry path. */
  readonly path: string;
  /** Physical viewBox, in millimetres. */
  readonly box: OFDBox;
  /** Native content rectangle after document inheritance, falling back to the paper. */
  readonly contentBox?: OFDBox;
  /** Page and template graphics in paint order. */
  readonly graphics: readonly OFDSceneGraphic[];
  /** Complete page-visible font resources keyed by native font ID. */
  readonly fonts?: ReadonlyMap<string, OFDSceneFont>;
}

/** One derived display snapshot, independent of serialization authority. */
export interface OFDSceneDocument {
  /** Physical pages in document order. */
  readonly pages: readonly OFDScenePage[];
  /** Explicit compatibility information for the host. */
  readonly diagnostics: readonly OFDSceneDiagnostic[];
}
