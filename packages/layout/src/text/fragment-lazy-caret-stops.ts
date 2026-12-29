import type {
  QuireTextCaretStop,
  QuireTextFragment,
  QuireTextFragmentLazyCloneOptions
} from "./types";
import { attachQuireTextFragmentSource } from "./fragment-source";

/** Lazy caret-stop source, accumulated document-position shift and the stops once read. */
interface QuireLazyTextFragmentCaretStopSource {
  /** Original fragment whose caret stops should be read only on demand. */
  readonly sourceFragment: QuireTextFragment;
  /** Accumulated document-position delta from source to current fragment. */
  readonly rangeDelta: number;
  /** Shifted caret stops after the first read. */
  cached?: readonly QuireTextCaretStop[] | undefined;
}

/** Mutable text fragment used while building a clone with lazy caret stops. */
type MutableQuireTextFragment = {
  -readonly [Key in keyof QuireTextFragment]: QuireTextFragment[Key];
};

/** Lazy caret-stop metadata keyed by cloned text-fragment identity. */
const lazyTextFragmentCaretStopStore =
  new WeakMap<QuireTextFragment, QuireLazyTextFragmentCaretStopSource>();

/**
 * One getter shared by every lazy fragment. A per-object closure, or turning an
 * existing data property into an accessor, moves V8 objects to dictionary mode.
 */
const lazyCaretStopsDescriptor: PropertyDescriptor = {
  configurable: true,
  enumerable: true,
  get: readLazyQuireTextFragmentCaretStops
};

/**
 * Reads and caches the caret stops of a lazy fragment.
 *
 * @param this - Fragment that owns the accessor.
 * @returns Its caret stops shifted into its document range.
 */
function readLazyQuireTextFragmentCaretStops(this: QuireTextFragment): readonly QuireTextCaretStop[] {
  const source = lazyTextFragmentCaretStopStore.get(this);
  if (source === undefined) return [];
  source.cached ??= shiftQuireTextFragmentCaretStops(source.sourceFragment.caretStops, source.rangeDelta);
  return source.cached;
}

/**
 * Clones a text fragment without opening lazy caret-stop getters.
 *
 * @param options - Source fragment plus replacement geometry and range fields.
 * @returns Cloned text fragment whose caret stops resolve on first read.
 */
export function cloneQuireTextFragmentWithLazyCaretStops(
  options: QuireTextFragmentLazyCloneOptions
): QuireTextFragment {
  const source = options.source;
  // `caretStops` is added last as an accessor, so the literal leaves it out.
  const clone = {
    id: options.id,
    text: source.text,
    range: options.range,
    rect: options.rect,
    font: source.font,
    lineHeight: source.lineHeight,
    baseline: options.baseline
  } as MutableQuireTextFragment;

  copyOptionalQuireTextFragmentFields(clone, source);
  defineQuireLazyTextFragmentCaretStops(
    clone,
    source,
    options.caretStopRangeDelta ?? 0
  );
  attachQuireTextFragmentSource(clone, source);

  return clone;
}

/**
 * Defers caret-stop reads and composes range shifts through clone chains.
 *
 * Define it on a fragment that does not yet own `caretStops` to keep the
 * fragment in V8's fast property mode.
 *
 * @param fragment - Cloned fragment that receives the lazy getter.
 * @param sourceFragment - Source fragment before the clone's range shift.
 * @param rangeDelta - Document-position delta applied by this clone.
 * @returns Nothing.
 */
export function defineQuireLazyTextFragmentCaretStops(
  fragment: QuireTextFragment,
  sourceFragment: QuireTextFragment,
  rangeDelta: number
): void {
  lazyTextFragmentCaretStopStore.set(
    fragment,
    resolveQuireLazyTextFragmentCaretStopSource(sourceFragment, rangeDelta)
  );
  Object.defineProperty(fragment, "caretStops", lazyCaretStopsDescriptor);
}

/**
 * Copies optional paint and shaping fields onto a cloned fragment.
 *
 * @param target - Mutable clone receiving optional fields.
 * @param source - Source fragment whose optional fields should be preserved.
 * @returns Nothing.
 */
function copyOptionalQuireTextFragmentFields(
  target: MutableQuireTextFragment,
  source: QuireTextFragment
): void {
  if (source.tab !== undefined) target.tab = source.tab;
  if (source.breakAfter !== undefined) target.breakAfter = source.breakAfter;
  if (source.clipToLine !== undefined) {
    target.clipToLine = source.clipToLine;
  }
  if (source.textColor !== undefined) {
    target.textColor = source.textColor;
  }
  if (source.horizontalScale !== undefined) target.horizontalScale = source.horizontalScale;
  if (source.paintOffset !== undefined) target.paintOffset = source.paintOffset;
  if (source.kerning !== undefined) target.kerning = source.kerning;
  if (source.letterSpacing !== undefined) {
    target.letterSpacing = source.letterSpacing;
  }
  if (source.trailingSpacing !== undefined) {
    target.trailingSpacing = source.trailingSpacing;
  }
  if (source.textBackgroundColor !== undefined) {
    target.textBackgroundColor = source.textBackgroundColor;
  }
  if (source.textBorder !== undefined) target.textBorder = source.textBorder;
  if (source.textDecoration !== undefined) {
    target.textDecoration = source.textDecoration;
  }
  if (source.underline !== undefined) target.underline = source.underline;
  if (source.emphasisMark !== undefined) {
    target.emphasisMark = source.emphasisMark;
  }
  if (source.glyphEffects !== undefined) {
    target.glyphEffects = source.glyphEffects;
  }
  if (source.textEffect !== undefined) target.textEffect = source.textEffect;
  if (source.hiddenText !== undefined) {
    target.hiddenText = source.hiddenText;
  }
  if (source.marks !== undefined) {
    target.marks = source.marks;
  }
  if (source.direction !== undefined) {
    target.direction = source.direction;
  }
  if (source.language !== undefined) {
    target.language = source.language;
  }
  if (source.shapedRun !== undefined) {
    target.shapedRun = source.shapedRun;
  }
  if (source.runAscent !== undefined) {
    target.runAscent = source.runAscent;
  }
  if (source.runDescent !== undefined) {
    target.runDescent = source.runDescent;
  }
}

/**
 * Resolves the original source fragment for a clone chain without reading stops.
 *
 * @param sourceFragment - Immediate clone source.
 * @param rangeDelta - Additional document-position delta to compose.
 * @returns Original source fragment and accumulated range delta.
 */
function resolveQuireLazyTextFragmentCaretStopSource(
  sourceFragment: QuireTextFragment,
  rangeDelta: number
): QuireLazyTextFragmentCaretStopSource {
  const source = lazyTextFragmentCaretStopStore.get(sourceFragment);
  if (source !== undefined) {
    return {
      sourceFragment: source.sourceFragment,
      rangeDelta: source.rangeDelta + rangeDelta
    };
  }

  return { sourceFragment, rangeDelta };
}

/**
 * Shifts caret-stop document positions without changing local geometry.
 *
 * @param caretStops - Source caret stops.
 * @param rangeDelta - Document-position delta to apply.
 * @returns Shifted caret stops, or the original array when no shift is needed.
 */
function shiftQuireTextFragmentCaretStops(
  caretStops: readonly QuireTextCaretStop[],
  rangeDelta: number
): readonly QuireTextCaretStop[] {
  if (rangeDelta === 0) {
    return caretStops;
  }

  const shifted: QuireTextCaretStop[] = new Array(caretStops.length);
  for (let index = 0; index < caretStops.length; index += 1) {
    const stop = caretStops[index]!;
    const position = stop.position;
    const shiftedPosition = position.bias === undefined
      ? { pos: position.pos + rangeDelta }
      : { pos: position.pos + rangeDelta, bias: position.bias };
    shifted[index] = {
      position: shiftedPosition,
      localX: stop.localX
    };
  }

  return shifted;
}
