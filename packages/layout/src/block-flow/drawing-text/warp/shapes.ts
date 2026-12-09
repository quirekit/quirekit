import type { QuireTextWarpShape } from "./types";

/** Curve depth as a fraction of the text area height at the presets' default adjust values. */
const depth = 0.2;

/** @param u - Horizontal fraction. @returns 0 at both ends, 1 in the middle. */
const bump = (u: number) => 1 - (2 * u - 1) ** 2;
/** @param u - Horizontal fraction. @returns 0 at both ends, 1 in the middle, with straight sides. */
const peak = (u: number) => 1 - Math.abs(2 * u - 1);
/** @param offset - Shift of both edges. @returns Envelope moving the whole line up or down. */
const shifted = (offset: (u: number) => number) => ({ kind: "envelope" as const, top: (u: number) => depth + offset(u), bottom: (u: number) => 1 - depth + offset(u) });
/** @param edge - Inset of both edges. @returns Envelope pinching or swelling the line symmetrically. */
const pinched = (edge: (u: number) => number) => ({ kind: "envelope" as const, top: edge, bottom: (u: number) => 1 - edge(u) });

/** Envelope presets approximating DrawingML preset text geometries at default adjust values. */
const envelopes: Readonly<Record<string, QuireTextWarpShape>> = {
  textCanUp: shifted(u => -depth * bump(u)),
  textCanDown: shifted(u => depth * bump(u)),
  textCurveUp: shifted(u => -depth * Math.sin(Math.PI * u / 2)),
  textCurveDown: shifted(u => -depth * Math.cos(Math.PI * u / 2)),
  textChevron: shifted(u => -depth * peak(u)),
  textChevronInverted: shifted(u => depth * peak(u)),
  textSlantUp: { kind: "envelope", top: u => depth * 2 * (1 - u), bottom: u => 1 - depth * 2 * u },
  textSlantDown: { kind: "envelope", top: u => depth * 2 * u, bottom: u => 1 - depth * 2 * (1 - u) },
  textInflate: pinched(u => depth * (1 - bump(u))),
  textDeflate: pinched(u => depth * bump(u)),
  textFadeRight: pinched(u => depth * u),
  textFadeLeft: pinched(u => depth * (1 - u))
};

/** Wave presets: direction and cycles of the sine, and default amplitude as a fraction of the area height. */
const waves: Readonly<Record<string, readonly [sign: number, cycles: number, amplitude: number]>> = {
  textWave1: [-1, 1, 0.125], textWave2: [1, 1, 0.125], textDoubleWave1: [-1, 2, 0.0625], textWave4: [1, 2, 0.0625]
};

/** Path presets by the arc family they follow. */
const paths: Readonly<Record<string, "archUp" | "archDown" | "circle">> = {
  textArchUp: "archUp", textArchDown: "archDown", textCircle: "circle", textButton: "archUp",
  textArchUpPour: "archUp", textArchDownPour: "archDown", textCirclePour: "circle", textButtonPour: "archUp"
};

/** Default first adjust angle of each arc family, in degrees. */
const defaultArcAngles = { archUp: 180, archDown: 0, circle: 180 } as const;

/**
 * Resolves the shape a preset bends text into.
 *
 * Arcs follow the preset geometry's adjust angle: an arch starts at it and ends mirrored about the top (or bottom),
 * a circle runs from it nearly all the way round.
 *
 * @param preset - Preset text warp name.
 * @param adjustments - Preset adjust values in DrawingML units.
 * @returns Bend shape, or undefined for presets drawn straight.
 */
export function resolveQuireTextWarpShape(
  preset: string,
  adjustments: Readonly<Record<string, number>> | undefined
): QuireTextWarpShape | undefined {
  const wave = waves[preset];
  if (wave !== undefined) {
    const [sign, cycles, fallback] = wave;
    const amplitude = Math.min(0.2, Math.max(0, (adjustments?.adj1 ?? adjustments?.adj ?? fallback * 100000) / 100000));
    const offset = (u: number) => sign * amplitude * Math.sin(2 * Math.PI * cycles * u);
    return { kind: "envelope", top: (u) => amplitude + offset(u), bottom: (u) => 1 - amplitude + offset(u) };
  }
  const family = paths[preset];
  if (family === undefined) return envelopes[preset];
  const raw = adjustments?.adj1 ?? adjustments?.adj;
  const value = Math.min(Math.max(raw === undefined ? defaultArcAngles[family] : raw / 60000, 0), 359.99999);
  let start = value;
  let sweep: number;
  if (family === "archUp") {
    sweep = ((540 - 2 * start) % 360 + 360) % 360 || 360;
  } else if (family === "archDown") {
    start = ((180 - value) % 360 + 360) % 360;
    const rest = ((value - start) % 360 + 360) % 360;
    sweep = start === 0 ? -180 : rest === 0 ? -360 : rest - 360;
  } else {
    sweep = 2 * (value > 180 ? 360 - value : value < 180 ? 180 - value : 179.99999);
  }
  return { kind: "path", start: start * Math.PI / 180, sweep: sweep * Math.PI / 180 };
}
