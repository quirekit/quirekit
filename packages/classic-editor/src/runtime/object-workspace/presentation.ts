import type { EditorUIClientAnchorResolution } from "@quirekit/editor-ui";
import type { ClassicEditorObjectWorkspaceLayout } from "../../types/object-workspace";

/** @param width - Width of the owning editor. @param mobile - Widest phone layout of the document shell. @returns Object-bar layout independent of the surrounding app. */
export function resolveClassicEditorObjectBarLayout(width: number, mobile: number): ClassicEditorObjectWorkspaceLayout {
  if (width < 480) return "narrow";
  if (width < mobile) return "compact";
  return "wide";
}

/** @param layout - Actual workspace size. @returns Shared native toolbar density, overflow and popup policy. */
export function classicEditorObjectToolbarOptions(layout: ClassicEditorObjectWorkspaceLayout) {
  const floating = layout === "wide";
  return {
    mode: floating ? "desktop" : "mobile",
    variant: floating ? "elevated" : "plain",
    "data-object-layout": floating ? "floating" : "bottom",
    popupPresentation: floating ? "anchored" : "bottom",
    overflow: "scroll"
  } as const;
}

/**
 * @param anchor - Object fragments in client coordinates from the live view.
 * @param clearance - Controls protruding above the first fragment, in CSS pixels.
 * @returns The primary anchor and its fragments, or null while the target has no layout.
 */
export function resolveClassicEditorObjectBarAnchor(anchor?: EditorUIClientAnchorResolution, clearance = 0) {
  if (anchor?.status !== "ready") return null;
  const rect = anchor.rects[0];
  if (!rect) return null;
  // A rotate handle is part of the target. Extending upwards preserves the lower edge for a flipped bar.
  const x = rect.x + rect.width / 2;
  if (clearance === 0) return { x, y: rect.y, rects: anchor.rects };
  const raised = { ...rect, y: rect.y - clearance, height: rect.height + clearance };
  return { x, y: raised.y, rects: [raised, ...anchor.rects.slice(1)] };
}
