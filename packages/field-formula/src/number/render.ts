import type { FieldNumberPictureSection } from "../types";

/**
 * Fills Word slots; unlike optional Intl digits, missing # positions are spaces.
 * @param magnitude - Already rounded absolute value.
 * @param section - Selected validated sign section.
 * @param automaticMinus - Whether the single-section picture needs a minus sign.
 * @returns Display including literal affixes and all significant padding.
 */
export function renderFieldNumberPicture(magnitude: number, section: FieldNumberPictureSection, automaticMinus: boolean): string {
  if (!section.whole) return section.prefix + section.suffix;
  let [whole, fraction = ""] = magnitude.toFixed(section.fraction.length).split(".");
  const required = section.whole.replace(/#/gu, "").length;
  whole = whole!.padStart(required, "0");
  const padding = " ".repeat(Math.max(0, section.whole.length - whole.length));
  if (section.grouped) whole = whole.replace(/\B(?=(\d{3})+(?!\d))/gu, ",");
  // Word keeps at least one decimal digit when a decimal point is present.
  // Remaining optional zero slots become spaces, not deleted characters.
  const minimum = Math.max(1, section.fraction.replace(/#/gu, "").length);
  let end = fraction.length;
  while (end > minimum && fraction[end - 1] === "0") end--;
  fraction = fraction.slice(0, end).padEnd(fraction.length, " ");
  return `${section.prefix}${automaticMinus ? "-" : ""}${padding}${whole}${fraction ? `.${fraction}` : ""}${section.suffix}`;
}
