import { describe, expect, it, vi } from "vitest";
import { readMindMapDocument, type MindMapDocument } from "@quirekit/mind-map";
import { createMindSearch, createMindSearchState, mindSearchCommitted, openMindSearch } from "./session";
import { mindSearchFeedback } from "./copy";
import { mindEditorTranslator } from "../../locale/resolve";

const map = readMindMapDocument({ version: 9, revision: 1, layout: "mind-map", root: { id: "root", text: "Plan", collapsed: false, children: [
  { id: "a", text: "plan A", collapsed: true, details: { note: "plan note", link: "https://example.com/plan" }, children: [{ id: "a1", text: "hidden plan", collapsed: false, children: [] }] }
] }, floatingTopics: [], annotations: [] });

/** @param readOnly - Whether the map refuses edits. @returns A recording editor double. */
function workspace(readOnly = false) {
  let current: MindMapDocument = map;
  const editor = {
    captureDraft: () => current,
    replaceDocument: vi.fn(async (next: MindMapDocument) => { current = next; }),
    showMatches: vi.fn(async () => true), clearMatches: vi.fn(async () => undefined),
    selectAnnotation: vi.fn(), focus: vi.fn(), getState: () => ({ readOnly, composing: false }) as never
  };
  const notes: unknown[] = [];
  const state = createMindSearchState();
  const search = createMindSearch(state, { editor: () => editor, openNote: (...args) => { notes.push(args); }, report: reason => { throw reason; } });
  return { editor, state, search, notes, document: () => current };
}

describe("find bar session", () => {
  it("searches topic text when Enter is pressed and cycles in both directions", async () => {
    const { state, search, editor } = workspace();
    openMindSearch(state, "find", null, false);
    state.findText = "plan";
    expect(mindSearchCommitted(state)).toBe(false);
    await search.select({ kind: "next" });
    expect([state.matches.length, state.active]).toEqual([3, 0]);
    expect(editor.showMatches).toHaveBeenLastCalledWith(["root", "a", "a1"], "root", true, undefined);
    await search.select({ kind: "previous" });
    expect(state.active).toBe(2);
    await search.select({ kind: "next" });
    expect(state.active).toBe(0);
  });

  it("names the unsearched fields that still match and searches them once checked", async () => {
    const { state, search, notes } = workspace();
    state.findText = "plan";
    await search.select({ kind: "next" });
    const t = mindEditorTranslator("zh-CN");
    expect(mindSearchFeedback(state, "zh-CN", t).elsewhere.map(hint => hint.label)).toEqual(["备注中还有 1 处", "链接中还有 1 处"]);
    state.scopes = ["note"];
    await search.recommit();
    await search.select({ kind: "index", index: 2 });
    expect(notes).toEqual([["a", 0, 4, true]]);
  });

  it("selects before replacing, then replaces one match per press as one step each", async () => {
    const { state, search, editor, document } = workspace();
    state.findText = "plan"; state.replaceText = "goal"; state.mode = "replace";
    await search.select({ kind: "replace" });
    expect(editor.replaceDocument).not.toHaveBeenCalled();
    await search.select({ kind: "replace" });
    expect(editor.replaceDocument).toHaveBeenCalledTimes(1);
    expect(document().root.text).toBe("goal");
    expect([state.matches.length, state.active]).toEqual([2, 0]);
  });

  it("replaces everything as one step and reports the count and skipped links", async () => {
    const { state, search, editor, document } = workspace();
    state.findText = "https://example.com/plan"; state.scopes = ["link"]; state.replaceText = "broken";
    await search.replaceAll();
    expect(editor.replaceDocument).not.toHaveBeenCalled();
    const t = mindEditorTranslator("zh-CN");
    expect(mindSearchFeedback(state, "zh-CN", t).notice).toBe("1 处链接替换后不是有效地址，已跳过");
    state.findText = "plan"; state.scopes = []; state.replaceText = "goal";
    await search.replaceAll();
    expect(editor.replaceDocument).toHaveBeenCalledTimes(1);
    expect(document().root.children[0]!.children[0]!.text).toBe("hidden goal");
    expect(mindSearchFeedback(state, "zh-CN", t).status).toBe("已替换 3 处");
  });

  it("opens read-only maps for finding only and folds opened branches when closed", async () => {
    const { state, search, editor } = workspace(true);
    openMindSearch(state, "replace", "a", true);
    expect([state.mode, state.branch]).toEqual(["find", "a"]);
    state.findText = "plan"; state.inSelection = true;
    await search.select({ kind: "next" });
    expect(state.matches.map(match => match.owner)).toEqual(["a", "a1"]);
    await search.close();
    expect(editor.clearMatches).toHaveBeenCalled();
    expect(state.open).toBe(false);
  });
});
