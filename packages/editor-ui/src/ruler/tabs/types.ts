/** How text aligns at a tab stop; `bar` draws a vertical line instead. */
export type EditorRulerTabAlignment = "left" | "center" | "right" | "decimal" | "bar";

/** One custom tab stop shown on the ruler. */
export interface EditorRulerTabStop {
  /** Page-relative position in the host's page units. */ readonly position: number;
  /** Stop kind. */ readonly alignment: EditorRulerTabAlignment;
}

/** DOM of the tab stops: the kind selector at the track's left end, stop markers and default ticks. */
export interface EditorRulerTabsView {
  /** Button cycling the kind the next click adds. */ readonly selector: HTMLButtonElement;
  /** Layer holding stop markers and default ticks. */ readonly layer: HTMLElement;
  /** Current stop markers in stop order. */ readonly markers: readonly HTMLButtonElement[];
  /** Removes the DOM. */ destroy(): void;
}

/** Everything one tab projection reads. */
export interface EditorRulerTabsInput {
  /** Rendered page width in CSS pixels. */ readonly pageWidthPixels: number;
  /** Paper width in page units. */ readonly pageWidth: number;
  /** Custom stops of the paragraph being written, page-relative; absent hides the stops. */ readonly stops?: readonly EditorRulerTabStop[];
  /** Page-relative default stops after the last custom stop. */ readonly defaults: readonly number[];
  /** Kind the next click adds. */ readonly selected: EditorRulerTabAlignment;
  /** Kinds the selector cycles through, in order. */ readonly kinds: readonly EditorRulerTabAlignment[];
  /** Localized copy. */
  readonly labels: {
    /** Selector tooltip for the selected kind. */ readonly selector: string;
    /** @param stop - Stop. @returns Its tooltip. */ readonly stop: (stop: EditorRulerTabStop) => string;
  };
}

/** Tab stop drag in progress. */
export interface EditorRulerTabDrag {
  /** Captured pointer. */ readonly pointerId: number;
  /** Index of the dragged stop. */ readonly index: number;
  /** Stops with the dragged one at its preview position. */ preview: readonly EditorRulerTabStop[];
  /** Whether releasing now removes the stop, because the pointer left the ruler. */ removing: boolean;
}

/** Host services of tab stop interaction. */
export interface EditorRulerTabInteractionOptions {
  /** @returns Paper width and the page-relative span stops may take, or undefined when unavailable. */
  readonly readGeometry: () => { readonly pageWidth: number; readonly start: number; readonly end: number } | undefined;
  /** @returns Stops of the paragraph being written, or undefined outside one. */ readonly readStops: () => readonly EditorRulerTabStop[] | undefined;
  /** @returns Kind a click adds. */ readonly readSelected: () => EditorRulerTabAlignment;
  /** Moves the selector to the next kind. */ readonly cycleSelected: () => void;
  /** @param raw - Raw page-relative position. @param precise - Alt held. @returns Snapped position. */ readonly snap: (raw: number, precise: boolean) => number;
  /** Commits a complete stop list after one add, move or removal. @param stops - New stops in position order. */
  readonly commit: (stops: readonly EditorRulerTabStop[]) => void;
  /** Opens the host's tab stop dialog. @param index - Stop double-clicked. */ readonly openDialog: (index: number) => void;
  /** Re-projects the ruler with the current preview. */ readonly render: () => void;
}

/** Tab stop interaction lifecycle. */
export interface EditorRulerTabInteraction {
  /** Current drag, if any. */ readonly preview: EditorRulerTabDrag | undefined;
  /** Discards the current drag. @returns Whether a drag was active. */ cancel(): boolean;
  /** Releases listeners. */ destroy(): void;
}
