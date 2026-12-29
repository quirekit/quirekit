import type { PaintFill, PaintFillOptions, PaintLocale, PaintOutline, PaintShadow } from "@quirekit/editor-ui/paint-settings";

export type { PaintFill, PaintFillOptions, PaintLocale, PaintOutline, PaintShadow };

/** What every group of paint settings takes. */
export interface PaintSettingsProps<Value> {
  /** Language of the labels. */
  readonly locale: PaintLocale;
  /** Current value; undefined when several differ. */
  readonly value: Value | undefined;
  /** Whether editing is blocked. */
  readonly disabled?: boolean;
  /** Called with a new value. */
  readonly onChange: (value: Value) => void;
}

/** Fill settings. */
export interface PaintFillSettingsProps extends PaintSettingsProps<PaintFill> {
  /** What may be chosen. */
  readonly options: PaintFillOptions;
}

/** Number with its unit in the label. */
export interface PaintNumberProps {
  /** Visible name with its unit. */
  readonly label: string;
  /** Current value. */
  readonly value: number;
  /** Smallest value. */
  readonly min: number;
  /** Largest value. */
  readonly max: number;
  /** Step of the arrow keys. */
  readonly step?: number;
  /** Whether editing is blocked. */
  readonly disabled: boolean;
  /** Called with another value within the bounds. */
  readonly onChange: (value: number) => void;
}

/** One color. */
export interface PaintColorProps {
  /** Name of the color. */
  readonly label: string;
  /** `#RRGGBB` color. */
  readonly value: string;
  /** Whether editing is blocked. */
  readonly disabled: boolean;
  /** Called with another `#RRGGBB` color. */
  readonly onChange: (color: string) => void;
}
