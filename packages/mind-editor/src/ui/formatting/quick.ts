import type { MindMapFormatting, MindMapStylePatch } from "@quirekit/mind-map";
import type { MindMapAppearance } from "@quirekit/mind-map-simple";
import { mindEditorTranslator } from "../../locale/resolve";
import type { MindEditorTranslate } from "../../locale/types";
import type { MindQuickStyle, MindShapeOption } from "./types";

const HEX = /^#[0-9a-f]{6}$/i;
const DARK = "#303b4b";

/** @param value - Theme color. @param fallback - Six-digit color used when the theme value is not one. @returns Portable six-digit color. */
function hex(value: string | undefined, fallback: string): string { return value && HEX.test(value) ? value.toLowerCase() : fallback; }
/** @param color - Six-digit color. @param amount - Share of the color, 0–1. @returns The color mixed with white. */
function tint(color: string, amount: number): string {
  const channel = (index: number) => Math.round(255 - (255 - Number.parseInt(color.slice(index, index + 2), 16)) * amount);
  return `#${[1, 3, 5].map(index => channel(index).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Quick styles for the selected topics. Colors are written as explicit six-digit values derived from
 * the current theme, so a styled topic keeps its look in exports and other editors.
 * @param appearance - Current theme colors. @param t - Scoped translator.
 * @returns Presets in picker order; the first clears every explicit color and outline.
 */
export function mindEditorQuickStyles(appearance: MindMapAppearance, t: MindEditorTranslate = mindEditorTranslator()): readonly MindQuickStyle[] {
  const primary = hex(appearance.primary, "#4855ec"), text = hex(appearance.text, "#172131");
  const surface = hex(appearance.surface, "#ffffff"), border = hex(appearance.border, "#c9d0dc");
  const soft = tint(primary, 0.12);
  return [
    { value: "default", label: t("styleDefault"), patch: { fill: null, color: null, borderColor: null, borderWidth: null },
      preview: { fill: surface, color: text, border } },
    { value: "accent", label: t("styleAccent"), patch: { fill: primary, color: "#ffffff", borderColor: primary, borderWidth: 0 },
      preview: { fill: primary, color: "#ffffff", border: null } },
    { value: "soft", label: t("styleSoft"), patch: { fill: soft, color: primary, borderColor: soft, borderWidth: 0 },
      preview: { fill: soft, color: primary, border: null } },
    { value: "outline", label: t("styleOutline"), patch: { fill: "#ffffff", color: primary, borderColor: primary, borderWidth: 2 },
      preview: { fill: "#ffffff", color: primary, border: primary } },
    { value: "plain", label: t("stylePlain"), patch: { fill: "transparent", color: text, borderColor: null, borderWidth: 0 },
      preview: { fill: "transparent", color: text, border: null } },
    { value: "dark", label: t("styleDark"), patch: { fill: DARK, color: "#ffffff", borderColor: DARK, borderWidth: 0 },
      preview: { fill: DARK, color: "#ffffff", border: null } },
  ];
}

/** @param style - Candidate preset. @param current - Selection formatting. @returns Whether every field the preset writes already matches. */
export function mindEditorQuickStyleActive(style: MindQuickStyle, current: MindMapFormatting): boolean {
  return (Object.entries(style.patch) as [keyof MindMapStylePatch, unknown][])
    .every(([key, value]) => value === null ? current[key] === undefined : current[key] === value);
}

/** @param t - Scoped translator. @returns Theme default followed by every admitted outline. */
export function mindEditorShapeOptions(t: MindEditorTranslate = mindEditorTranslator()): readonly MindShapeOption[] {
  return [{ shape: undefined, label: t("styleDefault") }, { shape: "rectangle", label: t("rectangle") },
    { shape: "rounded", label: t("roundedShort") }, { shape: "ellipse", label: t("ellipse") }, { shape: "diamond", label: t("diamond") }];
}
