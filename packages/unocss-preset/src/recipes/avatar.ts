import type { UserShortcuts } from "@unocss/core";

/** UnoCSS preset 发布的 Avatar anatomy 类。 */
export const avatarRecipeCatalog = Object.freeze([
  "qk-avatar",
  "qk-avatar--xs",
  "qk-avatar--sm",
  "qk-avatar--md",
  "qk-avatar--lg",
  "qk-avatar--xl",
  "qk-avatar--circle",
  "qk-avatar--square",
  "qk-avatar__surface",
  "qk-avatar__fallback",
  "qk-avatar__image",
  "qk-avatar__status",
  "qk-avatar__status--online",
  "qk-avatar__status--away",
  "qk-avatar__status--busy",
  "qk-avatar__status--offline",
  "qk-avatar-group",
  "qk-avatar-group__overflow"
]);

/** Avatar 单体、状态和 Group 的 UnoCSS shortcuts。 */
export const avatarShortcuts = [
  ["qk-avatar", "relative inline-grid shrink-0 place-items-center align-middle", { layer: "qk-recipes" }],
  ["qk-avatar--circle", "rounded-full", { layer: "qk-recipes" }],
  ["qk-avatar--square", "rounded-qk-control", { layer: "qk-recipes" }],
  ["qk-avatar__surface", "relative grid size-full place-items-center overflow-hidden rounded-[inherit] bg-qk-action-soft text-qk-action-text", { layer: "qk-recipes" }],
  ["qk-avatar__fallback", "grid size-full place-items-center select-none font-semibold", { layer: "qk-recipes" }],
  ["qk-avatar__image", "absolute inset-0 size-full object-cover", { layer: "qk-recipes" }],
  ["qk-avatar__status", "absolute bottom-0 right-0 box-border rounded-full border-2 border-qk-surface-page", { layer: "qk-recipes" }],
  ["qk-avatar__status--online", "bg-qk-success-solid", { layer: "qk-recipes" }],
  ["qk-avatar__status--away", "bg-qk-warning-solid", { layer: "qk-recipes" }],
  ["qk-avatar__status--busy", "bg-qk-danger-solid", { layer: "qk-recipes" }],
  ["qk-avatar-group", "flex items-center", { layer: "qk-recipes" }],
  ["qk-avatar-group__overflow", "relative inline-grid shrink-0 place-items-center rounded-full border-2 border-qk-surface-page bg-qk-surface-selected font-semibold tabular-nums text-qk-text-secondary", { layer: "qk-recipes" }]
] satisfies UserShortcuts;

// A group's frame and overflow counter belong inside the same diameter as an individual avatar.
const avatarMetrics = {
  xs: { diameter: 20, text: 9, status: 7, count: 9 },
  sm: { diameter: 24, text: 10, status: 8, count: 10 },
  md: { diameter: 32, text: 12, status: 10, count: 11 },
  lg: { diameter: 40, text: 13, status: 12, count: 12 },
  xl: { diameter: 56, text: 16, status: 14, count: 14 }
};

/** Avatar 尺寸、文字比例、状态点和 Group 叠放使用的静态 CSS。 */
export const avatarStaticCss = [
  // Lazy images need a layout box before loading. Ark retains state ownership;
  // transparent pending images leave the fallback visible without display:none.
  ".qk-avatar__image[data-state=hidden]{opacity:0;pointer-events:none}",
  // Size steps are tuned for two initials; a lone glyph, typically one CJK
  // character, scales to about half the diameter so small avatars stay legible.
  ".qk-avatar__fallback[data-single-glyph]{font-size:1.4em}",
  ...Object.entries(avatarMetrics).map(([size, { diameter, text, status, count }]) => `
    .qk-avatar--${size}{width:${diameter}px;height:${diameter}px;font-size:${text}px;line-height:1}
    .qk-avatar--${size} .qk-avatar__status{width:${status}px;height:${status}px}
    .qk-avatar-group__overflow.qk-avatar--${size}{font-size:${count}px}
  `),
  ".qk-avatar__status--offline{background:var(--qk-color-icon-disabled)}",
  ".qk-avatar-group .qk-avatar__status{z-index:1}",
  ".qk-avatar-group>*+*{margin-inline-start:-8px}.qk-avatar-group>.qk-avatar{border:2px solid var(--qk-color-surface-page)}",
  ".qk-avatar-group>:is(.qk-avatar,.qk-avatar-group__overflow){box-sizing:border-box}",
  ".qk-avatar-group>*+:is(.qk-avatar--xs,.qk-avatar--sm){margin-inline-start:-4px}",
  ".qk-avatar-group>:is(.qk-avatar--xs,.qk-avatar--sm),:is(.qk-avatar--xs,.qk-avatar--sm) .qk-avatar__status{border-width:1px}"
].join("");
