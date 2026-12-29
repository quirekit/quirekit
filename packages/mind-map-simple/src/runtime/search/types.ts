/** Canvas edges covered by host chrome, in container CSS pixels. */
export interface MindMapViewInsets {
  /** Covered height at the top. */ readonly top?: number;
  /** Covered width at the right. */ readonly right?: number;
  /** Covered height at the bottom. */ readonly bottom?: number;
  /** Covered width at the left. */ readonly left?: number;
}
