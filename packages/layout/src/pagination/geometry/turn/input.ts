import type { QuirePageTurnPage } from "../types";
import { turnQuirePageStoryArrowKey } from "../turned-story";

/** Arrow key reaching the same logical direction on a vertical page. */
const turnedArrowKeys: Readonly<Record<string, string>> = {
  ArrowDown: "ArrowRight", ArrowUp: "ArrowLeft", ArrowLeft: "ArrowDown", ArrowRight: "ArrowUp"
};

/**
 * Maps a physical arrow key at a document position to its logical direction.
 *
 * Columns of a vertical page run downward and advance to the left, so down and up move
 * along the line while left and right move between lines. A story painted a quarter turn maps
 * keys by its own turn.
 *
 * @param readPages - Reads the snapshot pages with their document ranges; called for arrow keys only.
 * @param position - Document position of the moving selection head.
 * @param key - Physical key name.
 * @returns Logical key name, or the key itself off vertical pages.
 */
export function turnQuirePageArrowKey(
  readPages: () => readonly (QuirePageTurnPage & { readonly range: { readonly from: number; readonly to: number } })[] | undefined,
  position: number,
  key: string
): string {
  const turned = turnedArrowKeys[key];
  if (turned === undefined) return key;
  const story = turnQuirePageStoryArrowKey((readPages() ?? []).flatMap((page) => page.stories ?? []), position, key);
  if (story !== undefined) return story;
  const within = (range: { readonly from: number; readonly to: number }): boolean => position >= range.from && position <= range.to;
  return (readPages() ?? []).some((page) => page.writingMode !== undefined && within(page.range)
    && !(page.upright ?? []).some((item) => within(item.range))) ? turned : key;
}
