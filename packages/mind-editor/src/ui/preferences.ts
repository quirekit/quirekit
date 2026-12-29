import type { MindMapPointerMode } from "@quirekit/mind-map-simple";

/** Per-browser preference for the outline beside the canvas. */
const OUTLINE_KEY = "quirekit-mind-editor-outline";
/** Window width below which the outline would cover the canvas, so it starts collapsed. */
const OPEN_MIN_WIDTH = 1100;

/** @returns The remembered outline visibility, or open on wide windows when nothing is stored. */
export function readOutlineOpen(): boolean {
  try {
    const stored = localStorage.getItem(OUTLINE_KEY);
    if (stored === "open" || stored === "closed") return stored === "open";
  } catch { /* Unavailable storage falls back to the window width. */ }
  return typeof window !== "undefined" && window.innerWidth >= OPEN_MIN_WIDTH;
}

/** @param value - Outline visibility chosen in either framework. */
export function writeOutlineOpen(value: boolean): void {
  try { localStorage.setItem(OUTLINE_KEY, value ? "open" : "closed"); } catch { /* The choice lasts for this page only. */ }
}

/** Per-browser preference; the canvas behaves the same way next time this browser opens a map. */
const POINTER_MODE_KEY = "quirekit-mind-editor-pointer-mode";

/** @returns The remembered drag mode, panning when nothing valid is stored. */
export function readPointerMode(): MindMapPointerMode {
  try { return localStorage.getItem(POINTER_MODE_KEY) === "select" ? "select" : "pan"; } catch { return "pan"; }
}

/** @param mode - Drag mode shared by both workspaces. */
export function writePointerMode(mode: MindMapPointerMode): void {
  try { localStorage.setItem(POINTER_MODE_KEY, mode); } catch { /* Unavailable storage keeps the choice for this page only. */ }
}
