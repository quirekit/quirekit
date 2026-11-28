/** Rectangle in the host's coordinate space. */
export interface EditorUIBlockRailRect {
  /** Left edge. */ readonly x: number;
  /** Top edge. */ readonly y: number;
  /** Width. */ readonly width: number;
  /** Height. */ readonly height: number;
}

/** Geometry of the hovered block the rail sits beside, in one coordinate space chosen by the host. */
export interface EditorUIBlockRailPlacementInput {
  /** Outer box of the block, or of the block's piece on this page or column. */ readonly block: EditorUIBlockRailRect;
  /** Box of the first line of text, when the block is text and that line lies in this piece. */ readonly firstLine?: { readonly y: number; readonly height: number } | null | undefined;
  /** Left edge of the column or content area the block belongs to. */ readonly contentLeft: number;
  /** Text blocks centre the handle on their first line; objects such as tables and images align it with their top. */ readonly kind: "text" | "object";
  /** Rail row height; 26 by default, as Classic. */ readonly railHeight?: number;
  /** Gap between the rail's right edge and the content; 8 by default, as Classic. */ readonly inset?: number;
  /** Distance below an object's top edge; 0 by default. */ readonly objectOffset?: number;
}

/** Where the rail goes. */
export interface EditorUIBlockRailPlacement {
  /** Right edge of the rail; the optional insert button grows leftwards from the handle. */ readonly right: number;
  /** Top edge of the rail row. */ readonly top: number;
  /** Vertical centre of the handle. */ readonly centerY: number;
}
