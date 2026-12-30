import type { MindMapAppearance } from "../types";

/** @param appearance - Host semantic colors. @returns Vendor presentation config, separate from node data. */
export function projectMindMapAppearance(appearance: MindMapAppearance): Record<string, unknown> {
  const node = { fontFamily: appearance.fontFamily, color: appearance.text, fontSize: 14,
    fillColor: appearance.surface, borderColor: appearance.border, borderWidth: 1,
    borderRadius: 6, hoverRectColor: appearance.primary, hoverRectRadius: 10 };
  return {
    backgroundColor: "transparent", lineColor: appearance.primary, lineWidth: 1.5,
    lineStyle: "curve", paddingX: 16, paddingY: 9,
    root: { ...node, fillColor: appearance.primary, color: appearance.onPrimary,
      borderColor: appearance.primary, fontSize: 18, fontWeight: "bold", paddingX: 24, paddingY: 14 },
    second: { ...node, fillColor: appearance.soft, borderColor: appearance.primary, fontSize: 15, marginX: 64, marginY: 24 },
    node: { ...node, marginX: 36, marginY: 10 },
  };
}

/** Diameter of the fold control; small enough to read as part of the connector, not as a button. */
export const MIND_MAP_FOLD_SIZE = 14;

/**
 * Fold control drawn like a connector joint rather than a button, so it is not mistaken for the
 * quick-add "+": a hollow dot while expanded, the hidden topic count while collapsed. Always shown.
 * @param appearance - Host semantic colors, absent for the renderer defaults.
 * @returns Renderer options for the fold control.
 */
export function projectMindMapFoldControl(appearance?: MindMapAppearance): Record<string, unknown> {
  const line = appearance?.primary ?? "#4855ec", surface = appearance?.surface ?? "#ffffff";
  return {
    expandBtnSize: MIND_MAP_FOLD_SIZE, isShowExpandNum: true, alwaysShowExpandBtn: true,
    expandBtnStyle: { color: line, fill: surface, strokeColor: line, fontSize: 9 },
    expandBtnIcon: { open: "", close: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="${line}" stroke-width="3"/></svg>` },
  };
}
