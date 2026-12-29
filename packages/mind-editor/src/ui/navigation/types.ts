import type { MindMapEditor, MindMapOutlineEntry } from "@quirekit/mind-map-simple";

/** Operations the outline delegates to its active document. */
export interface MindOutlineOwner {
  /** Live editor. A replacement invalidates the old command callbacks. */
  readonly editor: Pick<MindMapEditor,"getOutline"|"getState"|"execute"|"reveal"|"focus"|"select"|"setTopicText">;
  /** Mounted tree root in the active framework. */
  readonly tree: HTMLElement | null | undefined;
  /** @param reason - An error from the current editor. */
  report(reason: unknown): void;
  /** @param value - Context command shared with the canvas. */
  command(value: string): void;
}

/** Outline state independent of its host's reactivity and of canvas pan events. */
export interface MindOutlineState {
  /** Source index refreshed only by document revisions. */ readonly entries: readonly MindMapOutlineEntry[];
  /** Expanded ancestors independent of canvas collapsed state. */ readonly expanded: string[];
  /** Active inline edit. */ readonly renaming: string | null;
  /** Uncommitted topic text. */ readonly draft: string;
  /** Search text, interpreted literally. */ readonly query: string;
  /** Matching topics in source order. */ readonly matches: readonly MindMapOutlineEntry[];
  /** Zero-based displayed result page. */ readonly page: number;
  /** Zero-based current result, or -1 before navigation. */ readonly current: number;
  /** A collapsed topic could not be activated in read-only mode. */ readonly hidden: boolean;
}

/** Shared minimap event destinations. */
export interface MindOverviewOwner {
  /** Mounted preview surface in its own document. */ readonly svg: SVGSVGElement | null | undefined;
  /** Live permission to navigate. */ readonly blocked: boolean;
  /** Current canvas extent in world units. */ readonly viewport: {x:number; y:number; width:number; height:number};
  /** @param point - New world-space viewport center. */ pan(point: {x:number; y:number}): void;
  /** Closes only the minimap. */ close(): void;
}
