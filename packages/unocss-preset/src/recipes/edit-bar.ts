import type { UserShortcuts } from "@unocss/core";

/** Public EditBar recipe classes emitted by the preset. */
export const editBarRecipeCatalog = Object.freeze([
  "qk-edit-bar",
  "qk-edit-bar__bar",
  "qk-edit-bar__panel"
]);

/** UnoCSS shortcuts for the mobile edit bar and the panel that replaces the keyboard. */
export const editBarShortcuts = [
  ["qk-edit-bar", "flex flex-col box-border w-full border-0 border-t border-solid border-qk-border-subtle bg-qk-surface-raised pb-[env(safe-area-inset-bottom,0px)]", { layer: "qk-recipes" }],
  // Entries spread over the full width so every target keeps its own share of the edge.
  ["qk-edit-bar__bar", "flex min-h-48px items-center px-qk-inline-tight [&>.qk-toolbar]:[--qk-toolbar-item-height:var(--qk-control-comfortable)] [&>.qk-toolbar]:flex [&>.qk-toolbar]:w-full [&>.qk-toolbar]:justify-between", { layer: "qk-recipes" }],
  // Every panel has the same height of four control rows, or three on a short viewport, so
  // switching panels never moves the bar and the panel never outgrows the keyboard it replaces.
  // Panel controls keep the desktop Toolbar's look and proportions at a compact touch size, and flow in
  // order across rows and groups: full lines spread their spare width between controls, and the
  // trailing filler keeps the last line packed at the start.
  ["qk-edit-bar__panel", [
    "box-border overflow-y-auto overscroll-contain border-0 border-t border-solid border-qk-border-subtle p-qk-surface-compact [@media(max-height:559px)]:[--qk-edit-bar-rows:3]",
    "[&_.qk-toolbar]:w-full [&_.qk-toolbar\\_\\_content]:w-full [&_.qk-toolbar\\_\\_content--rows]:!flex-row [&_.qk-toolbar\\_\\_content--rows]:!flex-wrap [&_.qk-toolbar\\_\\_content--rows]:!items-center [&_.qk-toolbar\\_\\_content--rows]:!justify-between [&_.qk-toolbar\\_\\_content--rows]:![row-gap:var(--qk-edit-bar-row-gap)]",
    "[&_.qk-toolbar\\_\\_content--rows]:after:content-[''] [&_.qk-toolbar\\_\\_content--rows]:after:flex-auto [&_.qk-toolbar\\_\\_row]:!contents [&_.qk-toolbar\\_\\_group]:!contents [&_.qk-toolbar\\_\\_separator]:!hidden",
    "[&_.qk-toolbar]:[--qk-toolbar-item-height:var(--qk-control-comfortable)] [&_.qk-toolbar]:[--qk-toolbar-icon-size:20px] [&_.qk-toolbar]:[--qk-toolbar-split-disclosure-width:22px] [&_.qk-toolbar]:[--qk-toolbar-item-padding-inline:6px]",
    "[&_[data-qk-toolbar-item]]:!min-w-[var(--qk-edit-bar-row-size)] [&_.qk-toolbar\\_\\_split-disclosure[data-qk-toolbar-item]]:!min-w-[var(--qk-toolbar-split-disclosure-width)]",
    {
      "--qk-edit-bar-rows": "4",
      "--qk-edit-bar-row-size": "var(--qk-control-large)",
      "--qk-edit-bar-row-gap": "var(--qk-space-inline)",
      height: "calc(var(--qk-edit-bar-rows) * var(--qk-edit-bar-row-size) + (var(--qk-edit-bar-rows) - 1) * var(--qk-edit-bar-row-gap) + 2 * var(--qk-space-surface-compact))"
    }
  ], { layer: "qk-recipes" }]
] satisfies UserShortcuts;

/** EditBar is a mobile surface even in a desktop preview. Keep its entry positions and row pitch stable. */
export const editBarStaticCss = `
.qk-edit-bar__bar .qk-toolbar__item[data-qk-toolbar-item] {
  min-width: var(--qk-toolbar-item-height);
  margin: calc((var(--qk-control-touch-target) - var(--qk-toolbar-item-height)) / 2);
}
.qk-edit-bar__panel > .qk-toolbar {
  --qk-edit-bar-inset: calc((var(--qk-edit-bar-row-size) - var(--qk-toolbar-item-height)) / 2);
}
.qk-edit-bar__panel :is(.qk-toolbar__item,.qk-toolbar__field,.qk-toolbar__split) {
  margin-block: var(--qk-edit-bar-inset);
}
.qk-edit-bar__panel .qk-toolbar__icon-button:not(.qk-toolbar__split-disclosure) {
  min-width: var(--qk-toolbar-item-height) !important;
  margin-inline: var(--qk-edit-bar-inset);
}
.qk-edit-bar__panel .qk-toolbar__split { overflow: visible; }
.qk-edit-bar__panel .qk-toolbar__split .qk-toolbar__item { margin: 0; }
.qk-edit-bar .qk-toolbar__item { position: relative; }
.qk-edit-bar .qk-toolbar__item::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  inline-size: max(100%, var(--qk-control-touch-target));
  block-size: var(--qk-control-touch-target);
}
/* A split command and its disclosure share a seam, so only grow them vertically. */
.qk-edit-bar .qk-toolbar__split .qk-toolbar__item::after { inline-size: 100%; }
`;
