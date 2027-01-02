import type { MindMapDocument, MindMapNode } from "../model/types";
import type { MindMapLabelColors } from "../details/types";
import type { MindMapAnnotation } from "../annotations/types";

/** Portable selected subtrees, independent of their original canvas or host. */
export interface MindMapClipboard {
  /** Clipboard contract version, separate from document versions; 5 carries topic kinds, properties and references, 6 flags and labels, 7 the remaining marker groups, 8 label colours. */ readonly version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  /** Ordered topmost selected roots, including hidden descendants. */ readonly topics: readonly MindMapNode[];
  /** Objects wholly contained in this fragment, required from version 3. */ readonly annotations?: readonly MindMapAnnotation[];
  /** Colours of labels carried by this fragment, admitted from version 8. */ readonly labelColors?: MindMapLabelColors;
}

/** Atomic paste result with newly generated identities for selection. */
export interface MindMapPasteResult {
  /** Fully validated document after insertion. */ readonly document: MindMapDocument;
  /** Fresh top-level identities, in insertion order. */ readonly ids: readonly string[];
}
