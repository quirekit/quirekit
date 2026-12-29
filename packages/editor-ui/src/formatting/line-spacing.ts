import { chordText } from "@quirekit/ui/shared";

/** Line-spacing multiples offered by the compact ribbon menu, in menu order. */
export const editorLineSpacingMultiples = [1, 1.25, 1.5, 1.75, 2, 2.5, 3] as const;

/** One multiple offered by the compact ribbon menu. */
export type EditorLineSpacingMultiple = typeof editorLineSpacingMultiples[number];

/** Keymap names of the multiples that have a shortcut, keyed by the menu item key. */
export const editorLineSpacingShortcuts = { "1": "Mod-1", "1.5": "Mod-5", "2": "Mod-2" } as const;

/** @param value - Checked multiple or an unrepresented paragraph spacing.
 * @param moreLabel - Optional link to paragraph settings.
 * @param disabled - Whether the caller can write this selection.
 * @returns Ordered entries shared by native command lists. */
export function editorLineSpacingItems(value?:number|null,moreLabel?:string,disabled=false) {
  return [
    ...editorLineSpacingMultiples.map(multiple => ({
      checked:value === multiple,key:String(multiple),label:String(multiple),disabled
    })),
    ...(moreLabel ? [{key:"more",label:moreLabel,separatorBefore:true,disabled}] : [])
  ];
}

/** @param platform - Platform of the keyboard owner.
 * @returns Display shortcuts keyed by the shared multiple. */
export function editorLineSpacingHints(platform:string) {
  const apple = /Mac|iPhone|iPad/u.test(platform);
  return Object.fromEntries(Object.entries(editorLineSpacingShortcuts).map(
    ([key,shortcut]) => [key,chordText(shortcut.split("-"),apple)]
  ));
}
