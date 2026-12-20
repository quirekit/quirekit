import type { StaticShortcut } from "@unocss/core";
import { quireKitControlSizes } from "@quirekit/ui";

/** The trailing disclosure owns the end inset. Only the start side needs field padding. */
export const disclosureInsets = {
  "padding-inline-start": "var(--qk-field-inset)",
  "padding-inline-end": "0"
} as const;

/** Keep a 16px glyph centered in the trailing slot, including the smallest control height. */
export const disclosureSlot = "inline-flex w-[24px] shrink-0 items-center justify-center text-qk-icon-secondary data-[state=open]:rotate-180 transition-transform motion-reduce:transition-none";

/** Field text follows the same inset at a given density, regardless of the native input element. */
const fieldInsets = {
  xs: "var(--qk-space-inline)",
  sm: "calc(2 * var(--qk-space-inline-tight))",
  md: "calc(2 * var(--qk-space-inline-tight))",
  lg: "var(--qk-space-surface-compact)",
  xl: "var(--qk-space-surface-compact)"
};

/**
 * 为组件投影共享的高度与排版；多行内容可以只继承排版或最小高度。
 * @param prefix - 尺寸类前缀，不包含 --size 后缀。
 * @param geometry - 固定高度、最小高度或由内容决定高度。
 * @returns 引用语义 token 的静态 shortcuts。
 */
export function controlSizeShortcuts(prefix: string, geometry: "height" | "min-height" | "content" = "height"): StaticShortcut[] {
  return Object.entries(quireKitControlSizes).map(([size, role]) => [
    `${prefix}--${size}`,
    [{
      "--qk-control-size-height": `var(--qk-control-${role.height})`,
      "--qk-field-inset": fieldInsets[size as keyof typeof fieldInsets],
      "--qk-control-size-line-height": `calc(var(--qk-type-${role.typography}-font-size) * var(--qk-type-${role.typography}-line-height))`,
      ...(geometry === "content" ? {} : { [geometry]: `var(--qk-control-${role.height})` }),
      "font-size": `var(--qk-type-${role.typography}-font-size)`,
      "line-height": `var(--qk-type-${role.typography}-line-height)`
    }],
    { layer: "qk-recipes" }
  ]);
}


/**
 * 选择标记按各自的比例缩放，操作行仍遵守统一高度。
 * @param prefix - Checkbox 根或 RadioGroup 选项的尺寸类前缀。
 * @param ratios - 各档标记边长相对标准图标的比例。
 * @returns 行密度、标记比例与多行留白 shortcuts。
 */
export function choiceSizeShortcuts(
  prefix: string,
  ratios: Record<keyof typeof quireKitControlSizes, number>
): StaticShortcut[] {
  const sizes = Object.keys(quireKitControlSizes) as (keyof typeof quireKitControlSizes)[];
  return controlSizeShortcuts(prefix, "min-height").map(([name, value, meta], index) => [
    name,
    [
      ...(Array.isArray(value) ? value : [value]),
      {
        "--qk-choice-size": `calc(var(--qk-control-icon) * ${ratios[sizes[index]!]})`,
        "padding-block": "max(0px, calc((var(--qk-control-size-height) - max(var(--qk-control-size-line-height), var(--qk-choice-size))) / 2))"
      }
    ],
    meta ?? { layer: "qk-recipes" }
  ]);
}

/**
 * Projects two list densities without inheriting the trigger height.
 * @param prefix - Content anatomy class.
 * @returns Typography and minimum option geometry from semantic tokens.
 */
export function listDensityShortcuts(prefix: string): StaticShortcut[] {
  return ([['compact', 'default', 'compact'], ['regular', 'regular', 'control']] as const).map(([density, height, type]) => [
    `${prefix}--${density}`,
    [{
      "--qk-control-size-height": `var(--qk-control-${height})`,
      "--qk-control-size-line-height": `calc(var(--qk-type-${type}-font-size) * var(--qk-type-${type}-line-height))`,
      "font-size": `var(--qk-type-${type}-font-size)`,
      "line-height": `var(--qk-type-${type}-line-height)`
    }], { layer: "qk-recipes" }
  ]);
}
