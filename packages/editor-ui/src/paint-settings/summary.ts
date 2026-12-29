import { fillKindNames, paintMessage, paintName } from "./copy";
import { paintFillImage, paintOutlineImage, paintShadowImage } from "./image";
import type { PaintFill, PaintLocale, PaintOutline, PaintShadow, PaintSummary } from "./types";

/** @param locale - Language. @param fill - Current fill; undefined when several differ. @returns How one line shows it. */
export function describePaintFill(locale: PaintLocale, fill: PaintFill | undefined): PaintSummary {
  return fill ? { text: paintName(locale, fillKindNames[fill.kind]), swatch: fill.kind === "none" ? null : paintFillImage(fill) } : mixed(locale);
}

/** @param locale - Language. @param outline - Current outline, null for none; undefined when several differ. @returns How one line shows it. */
export function describePaintOutline(locale: PaintLocale, outline: PaintOutline | null | undefined): PaintSummary {
  if (outline === undefined) return mixed(locale);
  return outline ? { text: `${Math.round(outline.width * 100) / 100} ${paintMessage(locale, "points")}`, swatch: paintOutlineImage(outline) } : none(locale);
}

/** @param locale - Language. @param shadow - Current shadow, null for none; undefined when several differ. @returns How one line shows it. */
export function describePaintShadow(locale: PaintLocale, shadow: PaintShadow | null | undefined): PaintSummary {
  if (shadow === undefined) return mixed(locale);
  return shadow ? { text: paintMessage(locale, "some"), swatch: paintShadowImage(shadow) } : none(locale);
}

/** @param locale - Language. @returns Line for values that differ. */
function mixed(locale: PaintLocale): PaintSummary {
  return { text: paintMessage(locale, "mixed"), swatch: undefined };
}

/** @param locale - Language. @returns Line for having none. */
function none(locale: PaintLocale): PaintSummary {
  return { text: paintMessage(locale, "none"), swatch: null };
}
