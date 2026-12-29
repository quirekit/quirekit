import { expect, test, vi } from "vitest";
import { editorSearchKey, editorSearchPart, editorSearchRows, revealEditorSearchRow } from "./window";

test("reads only the shared window and snaps a distant active result into view", () => {
  const viewport = {scrollTop:0, clientHeight:280} as HTMLElement;
  const read = vi.fn(() => undefined);
  const results = {count:100000, activeIndex:99999, version:1, read};
  const top = revealEditorSearchRow(viewport, results.activeIndex);
  expect(top).toBe(2800000 - 280);
  expect(editorSearchRows(results,top).at(-1)?.index).toBe(99999);
  expect(read).toHaveBeenCalledTimes(16);
  expect(read).toHaveBeenLastCalledWith(99999,12);
  expect(revealEditorSearchRow(viewport,2)).toBe(56);
  expect(editorSearchPart("pdf-search","-results__row")).toBe("qk-editor-search-results__row pdf-search-results__row");
});

test("IME submission never advances a match", () => {
  const event = { key:"Enter", isComposing:true, shiftKey:true, preventDefault:vi.fn() };
  expect(editorSearchKey(event as unknown as KeyboardEvent)).toBeUndefined();
  expect(event.preventDefault).not.toHaveBeenCalled();
  event.isComposing = false;
  expect(editorSearchKey(event as unknown as KeyboardEvent)).toBe("previous");
  expect(event.preventDefault).toHaveBeenCalledOnce();
});
