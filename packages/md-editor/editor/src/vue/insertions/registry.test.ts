// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { ensureSyntaxTree } from "@quirekit/cm-language";
import { EditorSelection } from "@quirekit/cm-state";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { createMdEditor } from "../../editor";
import { insertionItems } from "../toolbar/insertion";
import { blockInsertionItems } from "../blocks/insertion/catalog";
import { mdHostInsertion, openMdHostInsertionAtSelection, setMdHostInsertions } from "./registry";
import type { MdHostInsertion } from "./types";

const editors: MsfeEditor[] = [];

/** @param markdown - Test document. @param position - Initial caret. @returns A mounted editor. */
function fixture(markdown: string, position: number): MsfeEditor {
  const parent = document.createElement("div"); document.body.append(parent);
  const editor = createMdEditor({ parent, markdown }); editors.push(editor);
  expect(ensureSyntaxTree(editor.state, editor.state.doc.length, 5000)).not.toBeNull();
  editor.run(() => ({ selection: EditorSelection.cursor(position) }));
  return editor;
}
/** @returns A host insertion whose result the test settles, plus its settle function and abort signal. */
function deferred(): { host: MdHostInsertion; settle: (source: string | null) => void; signal: () => AbortSignal | undefined } {
  let settle: (source: string | null) => void = () => undefined, signal: AbortSignal | undefined;
  const host: MdHostInsertion = { id: "map", label: "思维导图文档", icon: "mindMap",
    run: context => { signal = context.signal; return new Promise(resolve => { settle = resolve; }); } };
  return { host, settle: source => settle(source), signal: () => signal };
}
/** @returns Pending promise callbacks. */
const flush = (): Promise<void> => new Promise(resolve => setTimeout(resolve));
afterEach(() => { editors.splice(0).forEach(editor => editor.destroy()); document.body.replaceChildren(); });

describe("host insertions", () => {
  it("joins the diagrams group of the toolbar menu and the shared block catalog", () => {
    const editor = fixture("alpha\n\nbeta", 5);
    setMdHostInsertions(editor, [deferred().host]);
    const diagrams = insertionItems(editor, "zh-CN").find(group => group.value === "diagrams")?.children ?? [];
    expect(diagrams[0]).toMatchObject({ value: "host:map", label: "思维导图文档", icon: "mindMap", disabled: false });
    expect(blockInsertionItems(editor, "zh-CN").flatMap(group => group.children ?? []).some(item => item.value === "host:map")).toBe(true);
    expect(mdHostInsertion(editor, "host:map")?.id).toBe("map");
    expect(mdHostInsertion(editor, "mindMap")).toBeUndefined();
  });

  it("inserts the resolved block at the caret captured when the menu opened, after unrelated edits", async () => {
    const editor = fixture("alpha\n\nbeta", 5);
    const { host, settle } = deferred();
    setMdHostInsertions(editor, [host]);
    expect(openMdHostInsertionAtSelection(editor, "host:map", editor.captureTarget())).toBe(true);
    editor.run(state => ({ changes: { from: state.doc.length, insert: " gamma" } }));
    settle("![计划](/d/abc)");
    await flush();
    expect(editor.getMarkdown()).toBe("alpha\n\n![计划](/d/abc)\n\nbeta gamma");
  });

  it("writes nothing when cancelled, and aborts the host when the editor goes away", async () => {
    const editor = fixture("alpha", 5);
    const first = deferred(), second = deferred();
    setMdHostInsertions(editor, [first.host]);
    openMdHostInsertionAtSelection(editor, "host:map");
    first.settle(null);
    await flush();
    expect(editor.getMarkdown()).toBe("alpha");
    setMdHostInsertions(editor, [second.host]);
    openMdHostInsertionAtSelection(editor, "host:map");
    editor.destroy();
    expect(second.signal()?.aborted).toBe(true);
  });
});
