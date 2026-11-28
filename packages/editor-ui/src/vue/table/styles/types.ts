/** Already resolved border in thumbnail coordinates, without document-format units. */
export interface EditorUITableStylePreviewBorder {
  /** Positive stroke thickness. */ readonly width: number;
  /** CSS color, including currentColor for automatic color. */ readonly color: string;
}
/** One resolved sample cell; hosts own style resolution. */
export interface EditorUITableStylePreviewCell {
  /** Zero-based row. */ readonly row: number;
  /** Zero-based column. */ readonly column: number;
  /** CSS fill or null. */ readonly fill: string | null;
  /** Resolved four-side strokes. */ readonly borders: Readonly<Record<"top" | "right" | "bottom" | "left", EditorUITableStylePreviewBorder | null>>;
  /** Whether placeholder text is bold. */ readonly bold: boolean;
}
/** Bounded sample geometry, never the mounted document scene. */
export interface EditorUITableStylePreview {
  /** Positive row count. */ readonly rows: number;
  /** Positive column count. */ readonly columns: number;
  /** Resolved sample cells. */ readonly cells: readonly EditorUITableStylePreviewCell[];
}
/** Thumbnail paint with shared edges drawn once. */
export interface EditorUITableStylePreviewSegment extends EditorUITableStylePreviewBorder {
  /** Physical edge identity. */ readonly key: string;
  /** SVG path data. */ readonly d: string;
}
/** Host-owned choice displayed by the shared gallery. */
export interface EditorUITableStyleChoice {
  /** Model style id. */ readonly value: string;
  /** Localized accessible name. */ readonly label: string;
  /** Optional per-style capability. */ readonly disabled?: boolean;
  /** Resolved sample, when available. */ readonly preview?: EditorUITableStylePreview;
}
/** One conditional-region switch. */
export interface EditorUITableStyleOption {
  /** Model key carried unchanged to the host. */ readonly value: string;
  /** Localized name. */ readonly label: string;
  /** Current enabled state. */ readonly checked: boolean;
}
/** Model-independent style gallery and look controls. */
export interface EditorUITableStylePanelProps {
  /** Accessible gallery title. */ readonly label: string;
  /** Current style or no style. */ readonly value: string | null;
  /** Ordered, resolved styles. */ readonly items: readonly EditorUITableStyleChoice[];
  /** Conditional-region controls in product order. */ readonly options: readonly EditorUITableStyleOption[];
  /** Localized switch-group heading. */ readonly optionsLabel: string;
  /** Localized application-mode label. */ readonly keepFormattingLabel: string;
  /** Current application preference. */ readonly keepFormatting: boolean;
  /** Exact-target capability or pending command state. */ readonly disabled?: boolean;
}
