import type { MindMapFormatting, MindMapNodeStyle, MindMapStylePatch } from "@quirekit/mind-map";
import type { MindStyleSelectField } from "./types";

export const themeKeys = { blue: "themeBlue", slate: "themeSlate", ink: "themeInk", coral: "themeCoral", ocean: "themeOcean", forest: "themeForest", amber: "themeAmber", violet: "themeViolet", spectrum: "themeSpectrum" } as const;

/** @param values - The current formatting projection. @returns Select models including imported explicit sizes. */
export function mindStyleOptions(values: MindMapFormatting) {
  /** @param key - Canonical field. @returns Shared selector value, retaining mixed state as an empty placeholder. */
  function selected(key: keyof MindMapNodeStyle): string {
    const value = values[key]; return value === undefined ? "default" : value === null ? "" : String(value);
  }
  /** @param field - Property selector. @returns Presets plus any valid imported explicit numeric value. */
  function choices(field: MindStyleSelectField) {
    const value = selected(field.key);
    return value && !field.items.some(item => item.value === value)
      ? [...field.items, { value, label: `${value} px` }] : field.items;
  }
  return { choices, selected };
}

/** @param key - Canonical field. @param value - Selected preset. @returns Style intent with typed numerics and an explicit reset. */
export function mindStylePatch(key: keyof MindMapNodeStyle, value: string): MindMapStylePatch {
  const scalar = value === "default" ? null : key === "bold" ? value === "true"
    : ["fontSize", "borderWidth", "lineWidth"].includes(key) ? Number(value) : value;
  return { [key]: scalar };
}
