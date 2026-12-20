/** A rectangle in master coordinates, in English Metric Units. */
export interface MasterBounds {
  /** Left. */
  x: number;
  /** Top. */
  y: number;
  /** Width. */
  w: number;
  /** Height. */
  h: number;
}

/** Local type overrides. Missing properties retain the template's settings. */
export interface MasterTypography {
  /** Latin and East Asian typeface. */
  font?: string;
  /** Font size in points. */
  size?: number;
  /** Explicit weight. */
  bold?: boolean;
  /** RGB text color, including #. */
  color?: string;
}

/** A paragraph level in a master text style. */
export interface MasterTextStyle extends MasterTypography {
  /** Default category. */
  role: 'title' | 'body' | 'other';
  /** One-based list level. */
  level: number;
}

/** Editable display properties of a master decoration. */
export interface MasterDecorationPatch extends MasterTypography {
  /** Visible text. */
  text?: string;
  /** Drawing name. */
  name?: string;
  /** Geometry in EMU. */
  bounds?: MasterBounds;
  /** Solid fill, or null for transparent. */
  fill?: string | null;
}

/** Explicit operation on a top-level decoration, never a placeholder. */
export type MasterDecorationEdit =
  | ({ op: 'add'; kind: 'rect' | 'roundRect' | 'ellipse' | 'text'; bounds: MasterBounds } & MasterDecorationPatch)
  | { op: 'image'; bytes: Uint8Array; bounds: MasterBounds; name?: string }
  | ({ op: 'update'; id: number } & MasterDecorationPatch)
  | { op: 'remove'; id: number };
