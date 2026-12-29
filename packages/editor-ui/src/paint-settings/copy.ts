import type { DrawingDashPreset } from "@quirekit/drawing-geometry";
import type { PaintCompound, PaintFillKind, PaintGradientType, PaintLocale } from "./types";

/** A name in Chinese and English. */
type Name = readonly [string, string];

/** Labels of the settings. */
const names = {
  fill: ["填充", "Fill"], outline: ["轮廓", "Outline"], shadow: ["阴影", "Shadow"], none: ["无", "None"], some: ["有", "On"], solidLine: ["实色", "Solid"],
  mixed: ["混合", "Mixed"], points: ["磅", "pt"], color: ["颜色", "Color"], transparency: ["透明度（%）", "Transparency (%)"],
  presets: ["预设", "Presets"], preset: ["主题色", "Theme color"], type: ["类型", "Type"], start: ["起点", "Start"], angle: ["角度（°）", "Angle (°)"],
  stop: ["色标", "Stop"], stopsHelp: ["点色带添加色标，拖动色标改位置", "Click the bar to add a stop, drag a stop to move it"],
  position: ["位置（%）", "Position (%)"], removeStop: ["删除色标", "Remove stop"], rotate: ["随形状旋转", "Rotate with shape"],
  pattern: ["图案", "Pattern"], foreground: ["前景", "Foreground"], background: ["背景", "Background"], width: ["粗细（磅）", "Width (pt)"], dash: ["线型", "Dash"],
  compound: ["复合类型", "Compound"], blur: ["模糊（磅）", "Blur (pt)"], distance: ["距离（磅）", "Distance (pt)"]
} as const satisfies Readonly<Record<string, Name>>;

/** Name of one label. */
export type PaintMessage = keyof typeof names;

/** Names of fill kinds. */
export const fillKindNames = {
  none: ["无", "None"], solid: ["纯色", "Solid"], gradient: ["渐变", "Gradient"], pattern: ["图案", "Pattern"]
} as const satisfies Readonly<Record<PaintFillKind, Name>>;

/** Names of gradient types. */
export const gradientTypeNames = {
  linear: ["线性", "Linear"], circle: ["射线", "Radial"], rect: ["矩形", "Rectangle"], shape: ["路径", "Path"]
} as const satisfies Readonly<Record<PaintGradientType, Name>>;

/** Names of preset dashes. */
export const dashNames = {
  solid: ["实线", "Solid"], sysDot: ["圆点", "Round dot"], sysDash: ["方点", "Square dot"], dash: ["短划线", "Dash"], dashDot: ["划线点", "Dash dot"],
  lgDash: ["长划线", "Long dash"], lgDashDot: ["长划线点", "Long dash dot"], lgDashDotDot: ["长划线点点", "Long dash dot dot"],
  dot: ["点线", "Dot"], sysDashDot: ["短划线点", "Short dash dot"], sysDashDotDot: ["短划线点点", "Short dash dot dot"]
} as const satisfies Readonly<Record<DrawingDashPreset, Name>>;

/** Names of compound styles. */
export const compoundNames = {
  sng: ["单线", "Single"], dbl: ["双线", "Double"], thickThin: ["上粗下细", "Thick thin"], thinThick: ["上细下粗", "Thin thick"], tri: ["三线", "Triple"]
} as const satisfies Readonly<Record<PaintCompound, Name>>;

/** @param locale - Language. @param name - Both names. @returns The one in the language. */
export function paintName(locale: PaintLocale, name: Name): string {
  return name[locale === "zh-CN" ? 0 : 1];
}

/** @param locale - Language. @param key - Label. @returns Its text. */
export function paintMessage(locale: PaintLocale, key: PaintMessage): string {
  return paintName(locale, names[key]);
}
