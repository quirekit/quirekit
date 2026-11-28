import type { EditorRulerTooltipController } from "./tooltip";
import type { EditorRulerDisplayUnit, EditorRulerMargins, EditorRulerParagraphMarkerPositions, EditorRulerParagraphSurfaceHandleKind, EditorRulerScaleElements } from "./types";

/** Elements that receive the ruler. */
export interface EditorRulerViewHosts {
  /** Ruler strip hosting the track and the unit switch. */ readonly host: HTMLElement;
  /** Positioning root for the tooltip and the drag guide. */ readonly root: HTMLElement;
}

/** Stable ruler DOM shared with pointer interaction. */
export interface EditorRulerView {
  /** Page-wide track. */ readonly track: HTMLElement;
  /** Left margin shade. */ readonly leftShade: HTMLElement;
  /** Right margin shade. */ readonly rightShade: HTMLElement;
  /** Tick scale. */ readonly scale: EditorRulerScaleElements;
  /** Left margin handle. */ readonly leftMarginHandle: HTMLButtonElement;
  /** Right margin handle. */ readonly rightMarginHandle: HTMLButtonElement;
  /** Paragraph markers by semantics. */ readonly paragraphHandles: Record<EditorRulerParagraphSurfaceHandleKind, HTMLButtonElement>;
  /** Character/centimetre switch. */ readonly unitButton: HTMLButtonElement;
  /** Shared tooltip. */ readonly tooltip: EditorRulerTooltipController;
  /** Vertical guide shown while dragging. */ readonly guide: HTMLElement;
  /** Removes the ruler DOM. */ destroy(): void;
}

/** Everything one ruler projection reads. */
export interface EditorRulerViewInput extends EditorRulerViewHosts {
  /** Scrolling document viewport; the drag guide ends at its bottom. */ readonly viewport: HTMLElement;
  /** Horizontal scroll of the viewport, keeping the unit switch visible. */ readonly scrollLeft: number;
  /** Rendered page box in client pixels. */ readonly pageRect: { readonly x: number; readonly width: number };
  /** Paper width in page units. */ readonly pageWidth: number;
  /** Persisted or previewed margins. */ readonly margins: EditorRulerMargins;
  /** Visible unit. */ readonly unit: EditorRulerDisplayUnit;
  /** Character pitch in page units. */ readonly characterPitch: number;
  /** Page units in one centimetre. */ readonly unitsPerCentimeter: number;
  /** Current paragraph markers, absent outside a paragraph. */
  readonly paragraph?: {
    /** Page-relative marker positions. */ readonly positions: EditorRulerParagraphMarkerPositions;
    /** Whether covered paragraphs differ. */ readonly mixed: boolean;
    /** Tooltip copy per marker. */ readonly labels: Record<EditorRulerParagraphSurfaceHandleKind, string>;
  } | undefined;
  /** Localized copy. */
  readonly labels: {
    /** Left margin tooltip. */ readonly left: string;
    /** Right margin tooltip. */ readonly right: string;
    /** Unit switch text. */ readonly unit: string;
    /** Unit switch tooltip. */ readonly unitAction: string;
  };
}
