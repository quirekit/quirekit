/** One thumbnail path in the preview frame. */
export interface EditorUIShapePreviewPath {
  /** SVG path data. */ readonly d: string;
  /** Whether the thumbnail strokes this path. */ readonly stroke: boolean;
  /** Whether the thumbnail fills this path. */ readonly fill: boolean;
}

/** Scale-independent preset thumbnail. */
export interface EditorUIShapePreview {
  /** Stroked outline paths. */ readonly paths: readonly EditorUIShapePreviewPath[];
  /** SVG viewBox fitting the painted curves, including out-of-frame leaders. */ readonly viewBox: string;
}
