/** Line-spacing multiples offered by the compact ribbon menu, in menu order. */
export const editorLineSpacingMultiples = [1, 1.25, 1.5, 1.75, 2, 2.5, 3] as const;

/** One multiple offered by the compact ribbon menu. */
export type EditorLineSpacingMultiple = typeof editorLineSpacingMultiples[number];

/** Keymap names of the multiples that have a shortcut, keyed by the menu item key. */
export const editorLineSpacingShortcuts = { "1": "Mod-1", "1.5": "Mod-5", "2": "Mod-2" } as const;
