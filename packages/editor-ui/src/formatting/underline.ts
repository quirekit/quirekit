import type { UnderlineStyle } from "@quirekit/extension-underline";

/** Shared names for the canonical underline styles in every product surface. */
export const editorUnderlineStyleLabels = {
  none: ["无", "None"],
  single: ["单线", "Single"], words: ["仅文字", "Words"], double: ["双线", "Double"], thick: ["粗线", "Thick"],
  dotted: ["点线", "Dotted"], dottedHeavy: ["粗点线", "Thick dotted"], dash: ["虚线", "Dashed"], dashedHeavy: ["粗虚线", "Thick dashed"],
  dashLong: ["长虚线", "Long dash"], dashLongHeavy: ["粗长虚线", "Thick long dash"], dotDash: ["点划线", "Dot dash"], dashDotHeavy: ["粗点划线", "Thick dot dash"],
  dotDotDash: ["双点划线", "Dot dot dash"], dashDotDotHeavy: ["粗双点划线", "Thick dot dot dash"], wave: ["波浪线", "Wave"], wavyHeavy: ["粗波浪线", "Thick wave"], wavyDouble: ["双波浪线", "Double wave"],
} as const satisfies Record<UnderlineStyle, readonly [string, string]>;

/** @param locale - Product locale. @param style - Native underline token. @returns Localized style name. */
export function editorUnderlineStyleLabel(locale: string, style: UnderlineStyle): string {
  return editorUnderlineStyleLabels[style][locale === "zh-CN" ? 0 : 1];
}

const nativeStyles = Object.keys(editorUnderlineStyleLabels) as UnderlineStyle[];

/**
 * @param locale - Toolbar locale.
 * @param styles - Supported styles in renderer preference order.
 * @returns Localized listbox title and exact actionable values.
 */
export function editorUnderlineGallery(locale: string, styles: readonly UnderlineStyle[] = nativeStyles) {
  return {
    label: locale === "zh-CN" ? "下划线" : "Underline",
    items: styles.map(value => ({ value, label: editorUnderlineStyleLabel(locale, value) }))
  };
}

/**
 * @param value - Style represented by one compact preview.
 * @returns Path and strokes in the shared 72 by 20 view box. No strokes means the explicit clear action.
 */
export function editorUnderlineSample(value: string) {
  const path = /wav/iu.test(value) ? "M4 8 Q6 4 8 8 T16 8 T24 8 T32 8 T40 8 T48 8 T56 8 T64 8 T68 8"
    : value === "words" ? "M4 10 H28 M40 10 H68" : "M4 8 H68";
  const dash = /dotted/iu.test(value) ? "1 2" : /dotdot/iu.test(value) ? "6 2 1 2 1 2"
    : /dotdash|dashdot/iu.test(value) ? "6 2 1 2" : /long/iu.test(value) ? "10 3" : /dash/iu.test(value) ? "5 3" : undefined;
  return {
    path, dash, width: /heavy|thick/iu.test(value) ? 2 : 1,
    lines: value === "none" ? [] : value === "double" || value === "wavyDouble" ? [0, 5] : [0]
  };
}
