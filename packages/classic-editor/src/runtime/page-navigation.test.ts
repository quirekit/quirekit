// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { QuireEditor } from "@quirekit/core";
import { EditorState, Schema, TextSelection } from "@quirekit/pm";
import { handleClassicEditorPageKey } from "./page-navigation";

const schema = new Schema({ nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} } });
const lineHeight = 20;
const viewportHeight = 200;

describe("Classic PageUp and PageDown", () => {
  it("moves the caret one screen and keeps its height on screen", async () => {
    const page = createPage(1);
    expect(await press(page, "PageDown")).toEqual({ anchor: 31, head: 31, scrollTop: 200 });
    expect(await press(page, "PageDown", true)).toEqual({ anchor: 31, head: 61, scrollTop: 400 });
    expect(await press(page, "PageUp")).toEqual({ anchor: 31, head: 31, scrollTop: 200 });
  });

  it("ends at the document's start or end when the viewport cannot scroll a whole screen", async () => {
    const page = createPage(1);
    expect(await press(page, "PageUp")).toEqual({ anchor: 1, head: 1, scrollTop: 0 });
    page.viewport.scrollTop = 1800;
    expect((await press(page, "PageDown")).head).toBe(page.editor.state.pm.doc.content.size - 1);
  });

  it("leaves other keys and modified page keys to the editor", () => {
    const page = createPage(1);
    for (const init of [{ key: "ArrowDown" }, { key: "PageDown", ctrlKey: true }, { key: "PageDown", altKey: true }]) {
      expect(handleClassicEditorPageKey(event(page.input, init), page.editor, page.viewport)).toBe(false);
    }
  });
});

/** Fake page: one paragraph per line, three positions each, laid out from document y 0. */
function createPage(caret: number) {
  const lines = 100;
  const doc = schema.node("doc", null, Array.from({ length: lines }, (_, index) => schema.node("paragraph", null, [schema.text(String(index % 10))])));
  let state = EditorState.create({ doc, selection: TextSelection.create(doc, caret) });
  const viewport = document.createElement("div");
  const dom = document.createElement("div");
  const input = document.createElement("textarea");
  dom.append(input);
  viewport.append(dom);
  document.body.append(viewport);
  let scrollTop = 0;
  Object.defineProperty(viewport, "clientHeight", { value: viewportHeight });
  Object.defineProperty(viewport, "scrollTop", {
    get: () => scrollTop,
    set: (value: number) => { scrollTop = Math.max(0, Math.min(value, lines * lineHeight - viewportHeight)); }
  });
  viewport.getBoundingClientRect = () => ({ top: 0, bottom: viewportHeight, left: 0, right: 400 }) as DOMRect;
  const mountedView = {
    dom,
    coordsAtPos: (pos: number) => {
      const top = Math.floor((pos - 1) / 3) * lineHeight - scrollTop;
      return { top, bottom: top + lineHeight, left: 10, right: 11 };
    },
    posAtCoords: ({ top }: { top: number }) => {
      const line = Math.floor((top + scrollTop) / lineHeight);
      return line < 0 || line >= lines ? null : { pos: line * 3 + 1, inside: -1 };
    }
  };
  const editor = {
    get isDestroyed() { return false; },
    get state() { return { pm: state }; },
    mountedView,
    commands: {
      setTextSelection: ({ from, to }: { from: number; to: number }) => {
        state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, from, to)));
        return true;
      }
    }
  } as unknown as QuireEditor;
  return { editor, input, viewport };
}

/** @param page - Fake page. @param key - Page key. @param shiftKey - Whether Shift is held. @returns Selection and scroll after the key. */
async function press(page: ReturnType<typeof createPage>, key: string, shiftKey = false) {
  expect(handleClassicEditorPageKey(event(page.input, { key, shiftKey }), page.editor, page.viewport)).toBe(true);
  await new Promise(resolve => requestAnimationFrame(() => resolve(undefined)));
  await Promise.resolve();
  const selection = page.editor.state.pm.selection;
  return { anchor: selection.anchor, head: selection.head, scrollTop: page.viewport.scrollTop };
}

/** @param target - Event target. @param init - Key event fields. @returns Keydown dispatched on the target. */
function event(target: HTMLElement, init: KeyboardEventInit): KeyboardEvent {
  const keydown = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(keydown, "target", { value: target });
  return keydown;
}
