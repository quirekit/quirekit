/** Live checks for typing on a selected topic. */
export interface MindMapTypingOptions {
  /** @returns Whether topics cannot be renamed. */ readOnly(): boolean;
  /** Toggles the selected branch when the keyboard delivers punctuation without keydown. */ fold(): void;
  /** @returns Whether a structural change is still running. */ busy(): boolean;
}

/** Typing ownership of one mounted canvas. */
export interface MindMapTypingBinding {
  /** Delivers text typed during a change, or follows the selection that change left. */ flush(): void;
  /** Releases listeners without changing topic text. */ dispose(): void;
}
