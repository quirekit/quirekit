import type { UserShortcuts } from "@unocss/core";

/** UnoCSS preset 发布的 Splitter anatomy 类。 */
export const splitterRecipeCatalog = Object.freeze([
  "qk-splitter-frame",
  "qk-splitter",
  "qk-splitter--horizontal",
  "qk-splitter--vertical",
  "qk-splitter--borderless",
  "qk-splitter__panel",
  "qk-splitter__panel-label",
  "qk-splitter__handle",
  "qk-splitter__handle--sm",
  "qk-splitter__handle--md",
  "qk-splitter__handle--line",
  "qk-splitter__handle--hover-line",
  "qk-splitter__handle--hover-bar",
  "qk-splitter__handle--grip",
  "qk-splitter__handle--custom",
  "qk-splitter__indicator",
  "qk-splitter__indicator-mark"
]);

/** Splitter 已批准 anatomy、方向、尺寸与状态的 UnoCSS shortcuts。 */
export const splitterShortcuts = [
  ["qk-splitter-frame", "min-h-0 min-w-0", { layer: "qk-recipes" }],
  [
    "qk-splitter",
    "flex size-full min-h-0 min-w-0 overflow-hidden rounded-qk-control border border-qk-border-default bg-qk-surface-page text-qk-text-primary",
    { layer: "qk-recipes" }
  ],
  ["qk-splitter--horizontal", "flex-row", { layer: "qk-recipes" }],
  ["qk-splitter--vertical", "flex-col", { layer: "qk-recipes" }],
  // An application shell owns its surfaces: the frame, the radius and the page fill all go, on the root and its panels.
  ["qk-splitter--borderless", "rounded-none border-0 bg-transparent [&>.qk-splitter\\_\\_panel]:bg-transparent", { layer: "qk-recipes" }],
  [
    "qk-splitter__panel",
    "relative min-h-0 min-w-0 overflow-auto bg-qk-surface-page [outline:none] focus-visible:bg-qk-surface-hover",
    { layer: "qk-recipes" }
  ],
  [
    "qk-splitter__panel-label",
    ["grid size-full min-h-20 grid-cols-1 place-items-center text-center text-qk-compact leading-qk-compact text-qk-text-secondary", {
      // Keep room for the label when a side panel reaches its minimum fraction.
      "padding-inline": "min(8%,var(--qk-space-surface))",
      "padding-block": "min(6%,var(--qk-space-surface-compact))",
      "overflow-wrap": "anywhere"
    }],
    { layer: "qk-recipes" }
  ],
  [
    "qk-splitter__handle",
    [
      "relative z-1 flex shrink-0 touch-none select-none items-center justify-center border-0 bg-transparent p-0 [outline:none] data-[disabled]:cursor-not-allowed",
      { appearance: "none" }
    ],
    { layer: "qk-recipes" }
  ],
  [
    "qk-splitter__handle--sm",
    "data-[orientation=horizontal]:w-px data-[orientation=vertical]:h-px",
    { layer: "qk-recipes" }
  ],
  [
    "qk-splitter__handle--md",
    "data-[orientation=horizontal]:w-0.5 data-[orientation=vertical]:h-0.5",
    { layer: "qk-recipes" }
  ],
  [
    "qk-splitter__handle--hover-bar",
    // The transparent trigger extends 2px over each pane, leaving an 8px visible gap.
    "data-[orientation=horizontal]:min-w-3 data-[orientation=horizontal]:-mx-0.5 data-[orientation=vertical]:min-h-3 data-[orientation=vertical]:-my-0.5",
    { layer: "qk-recipes" }
  ],
  [
    "qk-splitter__indicator",
    "pointer-events-none absolute inset-0 grid place-items-center overflow-visible transition-colors motion-reduce:transition-none",
    { layer: "qk-recipes" }
  ],
  [
    "qk-splitter__indicator-mark",
    "block",
    { layer: "qk-recipes" }
  ]
] satisfies UserShortcuts;

// Only the splitter that owns the frame paints the gap. A nested splitter must not restyle its host.
const framedBar = ".qk-splitter:not(.qk-splitter--borderless):has(> .qk-splitter__handle--hover-bar)";

/** Splitter 内置调整柄视觉与跨 anatomy 状态使用的静态 CSS。 */
export const splitterStaticCss = [
  // Mirror the registry's fine-pointer margin so resize cursors and hover feedback agree.
  '.qk-splitter__handle:not([data-disabled])::before{position:absolute;content:""}',
  ".qk-splitter__handle[data-orientation=horizontal]::before{inset:0 -5px}",
  ".qk-splitter__handle[data-orientation=vertical]::before{inset:-5px 0}",
  // DOM focus remains after pointer dragging; only keyboard focus retains visual emphasis.
  ".qk-splitter__handle--line .qk-splitter__indicator{background-color:var(--qk-color-border-subtle)}",
  ".qk-splitter__handle--line:not([data-disabled]):hover .qk-splitter__indicator,.qk-splitter__handle--line:not([data-disabled]):focus-visible .qk-splitter__indicator,.qk-splitter__handle--line:not([data-disabled])[data-dragging] .qk-splitter__indicator{background-color:var(--qk-color-action-primary)}",
  ".qk-splitter__handle--line[data-disabled] .qk-splitter__indicator{background-color:var(--qk-color-border-disabled)}",
  ".qk-splitter__handle--hover-line .qk-splitter__indicator{background-color:transparent}",
  ".qk-splitter__handle--hover-line:not([data-disabled]):hover .qk-splitter__indicator,.qk-splitter__handle--hover-line:not([data-disabled]):focus-visible .qk-splitter__indicator,.qk-splitter__handle--hover-line:not([data-disabled])[data-dragging] .qk-splitter__indicator{background-color:var(--qk-color-action-primary)}",
  // Let the workspace show through the full 8px gap without taking space from either pane.
  `${framedBar}{background-color:var(--qk-color-surface-workspace);border-color:var(--qk-color-border-subtle);border-radius:var(--qk-radius-group)}`,
  `${framedBar} > .qk-splitter__panel{border-radius:var(--qk-radius-group)}`,
  `${framedBar} > .qk-splitter__panel:not(:focus-visible){background-color:var(--qk-color-surface-raised)}`,
  ".qk-splitter__handle--hover-bar .qk-splitter__indicator-mark{width:4px;height:32px;border-radius:var(--qk-radius-pill);background:color-mix(in srgb,var(--qk-color-icon-secondary) 70%,transparent);opacity:0;transition:opacity var(--qk-motion-feedback-duration),background-color var(--qk-motion-feedback-duration)}",
  ".qk-splitter__handle--hover-bar[data-orientation=vertical] .qk-splitter__indicator-mark{width:32px;height:4px}",
  ".qk-splitter__handle--hover-bar.qk-splitter__handle--md[data-orientation=horizontal] .qk-splitter__indicator-mark{width:6px}",
  ".qk-splitter__handle--hover-bar.qk-splitter__handle--md[data-orientation=vertical] .qk-splitter__indicator-mark{height:6px}",
  ".qk-splitter__handle--hover-bar:not([data-disabled]):hover .qk-splitter__indicator-mark,.qk-splitter__handle--hover-bar:not([data-disabled]):focus-visible .qk-splitter__indicator-mark,.qk-splitter__handle--hover-bar:not([data-disabled])[data-dragging] .qk-splitter__indicator-mark{opacity:1}",
  ".qk-splitter__handle--hover-bar:not([data-disabled]):focus-visible .qk-splitter__indicator-mark,.qk-splitter__handle--hover-bar:not([data-disabled])[data-dragging] .qk-splitter__indicator-mark{background-color:var(--qk-color-action-primary)}",
  // After a pointer drag, an arrow key can resize the focused handle without matching :focus-visible.
  "html[data-qk-modality=keyboard] .qk-splitter__handle--hover-bar:not([data-disabled]):focus .qk-splitter__indicator-mark{background-color:var(--qk-color-action-primary);opacity:1}",
  "@media (hover:none){.qk-splitter__handle--hover-bar:not([data-disabled]) .qk-splitter__indicator-mark{opacity:1}}",
  // System palettes can merge both surfaces. Keep a single structural line behind the grip.
  `@media (forced-colors:active){
    .qk-splitter__handle--hover-bar > .qk-splitter__indicator::before {
      content:"";position:absolute;inset:0;margin:auto;forced-color-adjust:none;background:CanvasText;
    }
    .qk-splitter__handle--hover-bar[data-orientation=horizontal] > .qk-splitter__indicator::before{width:1px}
    .qk-splitter__handle--hover-bar[data-orientation=vertical] > .qk-splitter__indicator::before{height:1px}
    .qk-splitter__handle--hover-bar .qk-splitter__indicator-mark{position:relative;forced-color-adjust:none;background:CanvasText}
    html[data-qk-modality=keyboard] .qk-splitter__handle--hover-bar:not([data-disabled]):focus .qk-splitter__indicator-mark,
    .qk-splitter__handle--hover-bar:not([data-disabled]):is(:focus-visible,[data-dragging]) .qk-splitter__indicator-mark{background:Highlight}
  }`,
  "@media (prefers-reduced-motion:reduce){.qk-splitter__handle--hover-bar .qk-splitter__indicator-mark{transition:none}}",
  ".qk-splitter__handle--grip .qk-splitter__indicator,.qk-splitter__handle--custom .qk-splitter__indicator{background-color:transparent}",
  ".qk-splitter__handle--grip .qk-splitter__indicator-mark{position:relative;display:grid;width:8px;height:36px;place-items:center;border:1px solid var(--qk-color-border-default);border-radius:var(--qk-radius-pill);background:var(--qk-color-surface-raised);color:var(--qk-color-icon-secondary);opacity:0;transform:scale(.88);transition:opacity var(--qk-motion-feedback-duration),transform var(--qk-motion-feedback-duration),border-color var(--qk-motion-feedback-duration),color var(--qk-motion-feedback-duration)}",
  ".qk-splitter__handle--grip[data-orientation=vertical] .qk-splitter__indicator-mark{width:36px;height:8px}",
  ".qk-splitter__handle--grip .qk-splitter__indicator-mark::before{width:2px;height:2px;border-radius:var(--qk-radius-pill);background:currentColor;box-shadow:0 -5px 0 currentColor,0 5px 0 currentColor;content:\"\"}",
  ".qk-splitter__handle--grip[data-orientation=vertical] .qk-splitter__indicator-mark::before{box-shadow:-5px 0 0 currentColor,5px 0 0 currentColor}",
  ".qk-splitter__handle--grip:not([data-disabled]):hover .qk-splitter__indicator-mark,.qk-splitter__handle--grip:not([data-disabled]):focus-visible .qk-splitter__indicator .qk-splitter__indicator-mark,.qk-splitter__handle--grip:not([data-disabled])[data-dragging] .qk-splitter__indicator .qk-splitter__indicator-mark{border-color:var(--qk-color-border-focus);color:var(--qk-color-action-primary);opacity:1;transform:scale(1)}",
  ".qk-splitter__handle--grip[data-disabled] .qk-splitter__indicator-mark,.qk-splitter__handle--custom .qk-splitter__indicator-mark{display:none}",
  "@media (prefers-reduced-motion:reduce){.qk-splitter__handle--grip .qk-splitter__indicator-mark{transition:none}}"
].join("");
