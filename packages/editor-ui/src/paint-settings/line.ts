import type { DrawingDashPreset } from "@quirekit/drawing-geometry";
import { compoundNames, dashNames, paintMessage, paintName } from "./copy";
import type { PaintCompound, PaintLocale, PaintOutline, PaintShadow } from "./types";

/** Dashes always offered; others are listed only while in use. */
const commonDashes = ["solid", "sysDot", "sysDash", "dash", "dashDot", "lgDash", "lgDashDot", "lgDashDotDot"] as const satisfies readonly DrawingDashPreset[];
/** Outline a host without one starts with. */
export const defaultPaintOutline: PaintOutline = { color: "#404040", opacity: 1, width: 0.75, dash: "solid" };

/**
 * @param locale - Language of the names.
 * @param current - Dash in use.
 * @returns Dashes to choose from.
 */
export function paintDashes(locale: PaintLocale, current?: DrawingDashPreset): readonly { readonly value: DrawingDashPreset; readonly label: string }[] {
  const values: readonly DrawingDashPreset[] = commonDashes;
  return (current === undefined || values.includes(current) ? values : [...values, current]).map(value => ({ value, label: paintName(locale, dashNames[value]) }));
}

/** @param locale - Language of the names. @returns Having an outline or none. */
export function paintOutlineKinds(locale: PaintLocale): readonly { readonly value: "none" | "solid"; readonly label: string }[] {
  return [{ value: "none", label: paintMessage(locale, "none") }, { value: "solid", label: paintMessage(locale, "solidLine") }];
}

/** @param locale - Language of the names. @returns Compound styles to choose from. */
export function paintCompounds(locale: PaintLocale): readonly { readonly value: PaintCompound; readonly label: string }[] {
  return (Object.keys(compoundNames) as PaintCompound[]).map(value => ({ value, label: paintName(locale, compoundNames[value]) }));
}

/** Shadow a host without one starts with, to the bottom right. */
export const defaultPaintShadow: PaintShadow = { color: "#000000", opacity: 0.4, blur: 4, distance: 3, direction: 45 };

/** @param locale - Language of the names. @returns Having a shadow or none. */
export function paintShadowKinds(locale: PaintLocale): readonly { readonly value: "none" | "some"; readonly label: string }[] {
  return [{ value: "none", label: paintMessage(locale, "none") }, { value: "some", label: paintMessage(locale, "some") }];
}
