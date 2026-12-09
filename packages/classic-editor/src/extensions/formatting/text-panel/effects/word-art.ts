import type { TextEffect } from "@quirekit/extension-text-style";

/** The three independently chosen parts of a Word 2010 text effect. */
export type WordArtPart = "fill" | "outline" | "shadow";

/** Preset choices for each part; `plain` removes the part. */
export const wordArtPresets = {
  fill: {
    plain: undefined,
    sunset: { type: "gradient", path: "linear", angle: 90, scaled: false,
      stops: [{ position: 0, color: "#FFC000", opacity: 1 }, { position: 1, color: "#C00000", opacity: 1 }] },
    ocean: { type: "gradient", path: "linear", angle: 90, scaled: false,
      stops: [{ position: 0, color: "#9DC3E6", opacity: 1 }, { position: 1, color: "#1F4E79", opacity: 1 }] },
    none: { type: "none" }
  },
  outline: {
    plain: undefined,
    thin: { width: 0.75, color: "#404040", opacity: 1 },
    bold: { width: 1.5, color: "#1F4E79", opacity: 1 }
  },
  shadow: {
    plain: undefined,
    offset: { color: "#000000", opacity: 0.6, blur: 3, distance: 1.5, direction: 45 },
    soft: { color: "#000000", opacity: 0.4, blur: 6, distance: 3, direction: 45 }
  }
} as const satisfies { readonly [Part in WordArtPart]: Readonly<Record<string, TextEffect[Part]>> };

/** Preset name of one part. */
export type WordArtPreset<Part extends WordArtPart> = keyof typeof wordArtPresets[Part];

/**
 * Names the preset a part currently matches.
 * @param effect - Current direct text effect, null when absent, undefined when mixed.
 * @param part - Effect part.
 * @returns Preset name, `custom` for an imported value no preset matches, or undefined when mixed.
 */
export function readWordArtPreset(effect: TextEffect | null | undefined, part: WordArtPart): string | undefined {
  if (effect === undefined) return undefined;
  const current = JSON.stringify(effect?.[part]);
  return Object.entries(wordArtPresets[part]).find(([, value]) => JSON.stringify(value) === current)?.[0] ?? "custom";
}

/**
 * Replaces one part of a text effect with a preset, keeping the other parts.
 * @param effect - Current direct text effect.
 * @param part - Effect part.
 * @param preset - Preset name.
 * @returns New effect, or null when every part is plain.
 */
export function applyWordArtPreset(effect: TextEffect | null | undefined, part: WordArtPart, preset: string): TextEffect | null {
  const value = (wordArtPresets[part] as Readonly<Record<string, TextEffect[WordArtPart]>>)[preset];
  const next: Record<string, unknown> = { ...(effect ?? {}) };
  if (value === undefined) delete next[part];
  else next[part] = value;
  return Object.keys(next).length === 0 ? null : next as TextEffect;
}
