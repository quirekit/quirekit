/** How often an effect plays: a count, until the next click, or until the slide ends. */
export type AnimationRepeat = number | "untilNextClick" | "untilEnd";

/** How to stagger the text in one effect. Supply exactly one interval. */
export interface TextIteration {
  /** Animate grapheme clusters or words. */
  readonly by: "letter" | "word";
  /** Delay between units in milliseconds. */
  readonly intervalMs?: number;
  /** Delay as a percentage of the effect's duration. */
  readonly intervalPercent?: number;
  /** Start at the end of the text. */
  readonly backwards?: boolean;
}

/** Timing options of one effect. */
export interface EffectTiming {
  /** Repetitions, or null to play once. */
  readonly repeat: AnimationRepeat | null;
  /** Whether the object returns to how it looked before the effect once it ends. */
  readonly rewind: boolean;
  /** Shape whose click plays the effect, or null when it plays in the slide's click sequence. */
  readonly trigger: number | null;
  /** Name on the trigger media shape. Omit for a normal click. */
  readonly bookmark?: string;
  /** Native text build. Set null to remove it. */
  readonly iteration?: TextIteration | null;
}

/** Optional edits to an existing effect. Null clears an existing trigger or repeat. */
export type EffectTimingPatch = Partial<EffectTiming>;

/** Native graphic sub-targets. Indices are zero-based, with null for an unused axis. */
export type GraphicAnimationTarget =
  | { readonly kind: 'diagram'; readonly shapeId: number; readonly modelId: string }
  | { readonly kind: 'chart'; readonly shapeId: number; readonly build: 'gridLegend' | 'series' | 'category' | 'ptInSeries' | 'ptInCategory';
      readonly series: number | null; readonly category: number | null };

/** Range belonging to one unit of a paragraph. */
export interface AnimationUnitRange {
  /** Inclusive UTF-16 offset. */
  readonly start: number;
  /** Exclusive UTF-16 offset. */
  readonly end: number;
}
