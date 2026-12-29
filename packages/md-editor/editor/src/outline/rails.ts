import type { MdOutlinePosition } from "../types";
import type { MdRailInput } from "./types";

/** Outline column widths: the pinned panel, and the collapsed toggle. */
const OUTLINE = { side: 240, toggle: 40 } as const;
/** Comment card column width. */
const COMMENTS = 280;
/** Space between columns and at the editor edges. */
const GAP = 24;

/**
 * Reserves the minimum room on each side of an independently centered document. The outline stays at
 * the editor edge while comments sit beside the text, with block handles kept clear of both rails.
 * @param input - Rails to place.
 * @returns Root CSS variables, or undefined when no rail is shown.
 */
export function railStyle(input: MdRailInput): Record<string, string> | undefined {
  if (input.outline === "none" && !input.comments) return undefined;
  const gutter = input.blockControls ? 88 : GAP, outline = input.outline === "none" ? 0 : OUTLINE[input.outline];
  const atStart = input.outline !== "none" && input.outlinePosition === "start";
  const comments = input.comments ? COMMENTS + GAP : 0;
  const start = gutter + (atStart ? outline + GAP : 0), end = GAP + comments + (input.outline !== "none" && !atStart ? outline + GAP : 0);
  return {
    "--md-editor-rail-start": `${start}px`, "--md-editor-rail-end": `${end}px`, "--md-editor-block-gutter": `${gutter}px`,
    "--md-editor-outline-width": `${outline}px`, "--md-editor-comment-width": `${COMMENTS}px`, "--md-editor-comment-reserve": `${comments}px`,
    "--md-editor-toolbar-height": `${input.toolbarHeight}px`,
  };
}

/** Minimum editor width that keeps a readable document column beside the pinned outline. */
const sideMinWidth = 1040;
/** Extra width the comment rail takes when both rails are shown. */
const commentReserve = 304;
/** Space below sticky chrome that still counts as the start of the reading area. */
const readingOffset = 24;

/** @param width - Editor width. @param comments - Whether comments take a rail. @returns Whether the outline can pin. */
export function canPinOutline(width: number, comments = false): boolean {
  return width >= sideMinWidth + (comments ? commentReserve : 0);
}

/** @param root - Editor container. @param toolbar - Fixed toolbar. @returns Client-space reading line. */
export function outlineReadingLine(root: HTMLElement | null, toolbar: HTMLElement | null): number {
  const bar = toolbar?.getBoundingClientRect(), top = root?.getBoundingClientRect().top ?? 0;
  return (bar && bar.height ? bar.bottom : Math.max(0, top)) + readingOffset;
}

/**
 * Keep the trigger's physical side, collapse glyph and reserved rail in sync.
 * @param width - Width of the editor's owner, in CSS pixels.
 * @param comments - A comment rail takes room beside the text.
 * @param enabled - Outline requested for a full desktop document.
 * @param collapsed - Current reader's explicit collapse choice.
 * @param position - Host-configured logical side.
 * @returns Presentation mode and action placement for either host.
 */
export function outlinePresentation(width: number, comments: boolean, enabled: boolean, collapsed: boolean, position: MdOutlinePosition = "start") {
  const pinnable = canPinOutline(width, comments);
  return {
    pinnable, position,
    mode: !enabled ? "none" as const : pinnable && !collapsed ? "side" as const : "toggle" as const,
    closeIcon: position === "start" ? "panelLeftClose" as const : "panelRightClose" as const,
    placement: position === "start" ? "bottom-start" as const : "bottom-end" as const,
  };
}
