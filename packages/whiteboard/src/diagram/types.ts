import type { WhiteboardInlinePreview, WhiteboardScene } from "../types";

/** A transient node edit; omitted fields preserve the existing element. */
export interface WhiteboardDiagramNode {
  /** Stable Excalidraw element identity. */ readonly id: string;
  /** New nodes default to rectangle; existing types cannot be changed. */ readonly shape?: "rectangle" | "ellipse" | "diamond" | "text";
  /** Create a note or change the style of an existing note. */ readonly noteStyle?: "tape" | "plain" | "window";
  /** Text inside the shape, or the text element's content. */ readonly label?: string;
  /** Scene-local left position in pixels. */ readonly x?: number;
  /** Scene-local top position in pixels. */ readonly y?: number;
  /** Shape width in scene pixels. */ readonly width?: number;
  /** Shape height in scene pixels. */ readonly height?: number;
  /** Hex fill or transparent. */ readonly fill?: string;
  /** Hex stroke/text color. */ readonly color?: string;
  /** Label font size in pixels. */ readonly fontSize?: number;
}

/** A transient directed edge edit. */
export interface WhiteboardDiagramEdge {
  /** Stable arrow identity. */ readonly id: string;
  /** Source shape element ID. */ readonly from: string;
  /** Destination shape element ID. */ readonly to: string;
  /** Optional text attached to the arrow. */ readonly label?: string;
  /** Hex stroke/text color. */ readonly color?: string;
}

/** Position and size edits retain opaque resources and local path points. */
export type WhiteboardObjectEdit = Pick<WhiteboardDiagramNode,"id"|"x"|"y"|"width"|"height">;

/** Arrange a bounded set using its final directed connections. */
export interface WhiteboardDiagramLayout {
  /** Axis along which successive layers advance. */ readonly direction: "right" | "down";
  /** Existing or new node IDs in stable order. Defaults to this patch's nodes. */ readonly ids?: readonly string[];
  /** Preferred left edge in scene pixels. */ readonly x?: number;
  /** Preferred top edge in scene pixels. */ readonly y?: number;
}

/** Bounded edits projected into the native scene; never stored as another model. */
export interface WhiteboardDiagramPatch {
  /** Optional automatic arrangement after editing nodes and connections. */ readonly layout?: WhiteboardDiagramLayout;
  /** Optional new board title. */ readonly title?: string;
  /** Nodes to create or update, leaving other nodes alone. */ readonly nodes?: readonly WhiteboardDiagramNode[];
  /** Existing web, file, image, frame or path geometry updates. */ readonly objects?: readonly WhiteboardObjectEdit[];
  /** Connections to create or update. */ readonly edges?: readonly WhiteboardDiagramEdge[];
  /** Element IDs to remove, including their labels and incident connections. */ readonly remove?: readonly string[];
}

/** Explicit rendering authority installed by the host. */
export type WhiteboardSceneRenderer = (scene: WhiteboardScene) => Promise<{
  /** Normalized native source used for the preview. */ readonly scene: WhiteboardScene;
  /** Matching bounded PNG snapshot. */ readonly preview: WhiteboardInlinePreview;
}>;

/** Writable native element used only while preparing an isolated snapshot. */
export type DiagramElement = Record<string, import("../types").WhiteboardJson> & {
  /** Native identity. */ id: string;
  /** Native type discriminator. */ type: string;
  /** Native left position. */ x: number;
  /** Native top position. */ y: number;
  /** Native width. */ width: number;
  /** Native height. */ height: number;
};

/** The editable part of one visible object, with bound text and note decorations folded in. */
export interface WhiteboardDiagramItem {
  /** Stable page-local identity. */ readonly id: string;
  /** Full original text when present. */ readonly label?: string;
  /** Public geometry, style, lock state and endpoint identities. */
  readonly properties: Readonly<Record<string, string | number | boolean | null>>;
}
