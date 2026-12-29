// @vitest-environment happy-dom
import { expect, it, onTestFinished, vi } from "vitest";
import { EditorSelection } from "@quirekit/cm-state";
import { ensureSyntaxTree } from "@quirekit/cm-language";
import { Extension, readCodeLanguages, type CodeLanguage, type SourceCodeLanguages } from "@quirekit/msfe-core";
import { createMdEditor } from "../editor";
import { enterNewFence } from "../input/fences/language";
import { codeLanguageItems } from "./controls";
import { mdCodeLanguages } from "./languages";

/** @param languages - Exact host catalog. @param body - Sole line in a new unlabelled fence. @returns Source and catalog observations. */
function setup(languages: readonly CodeLanguage[], body: string) {
  const parent = document.createElement("div");
  document.body.append(parent);
  const seen: [number, SourceCodeLanguages | undefined][] = [];
  const extensions = [10, 1000].map(priority => Extension.create({
    name: "inspect" + priority, priority,
    onCreate() { seen.push([priority, readCodeLanguages(this.editor.state)]); },
  }));
  const editor = createMdEditor({ parent, markdown: "```\n" + body + "\n```", codeLanguages: languages, extensions });
  onTestFinished(() => { editor.destroy(); parent.remove(); });
  ensureSyntaxTree(editor.state, editor.state.doc.length, 5000);
  editor.setSelection(EditorSelection.single(4 + body.length));
  return { editor, seen, catalog: readCodeLanguages(editor.state)! };
}

it("uses one catalog across host extensions, aliases, input, undo and replacement", () => {
  const load = vi.fn(mdCodeLanguages[0]!.load);
  const { editor, seen, catalog } = setup([{ name: "typed", label: "Typed", aliases: ["tt"], load }, { name: "raw", load }], "TT");
  expect(seen.map(([priority]) => priority)).toEqual([1000, 10]);
  expect(seen.every(([, value]) => value === catalog)).toBe(true);
  expect(catalog.resolve("TT")).toBe(catalog.entries[0]);
  expect(codeLanguageItems("TT", "en", catalog).map(item => [item.label, item.value])).toEqual([
    ["Plain text", "language:"], ["Typed", "language:TT"], ["raw", "language:raw"]
  ]);
  expect(load).not.toHaveBeenCalled();
  const before = editor.getMarkdown();
  expect(editor.run(enterNewFence).ok).toBe(true);
  expect(editor.getMarkdown()).toBe("```TT\n\n```");
  editor.undo();
  expect(editor.getMarkdown()).toBe(before);
  expect(editor.replaceDocument("Fresh", "next").ok).toBe(true);
  expect(readCodeLanguages(editor.state)).toBe(catalog);
});

it("preserves an unknown fence when the host explicitly disables the language catalog", () => {
  const { editor, catalog } = setup([], "js");
  expect(codeLanguageItems("JS", "zh-CN", catalog).map(item => item.label)).toEqual(["纯文本", "JS"]);
  expect(enterNewFence(editor.state)).toBeNull();
});

it("cancels the active parser lifetime on unmount without publishing late errors", async () => {
  const host = document.body.appendChild(document.createElement("div"));
  let reject!: (error: Error) => void;
  const delayed = new Promise<never>((_, fail) => { reject = fail; });
  const load = vi.fn((_signal: AbortSignal) => delayed);
  const onError = vi.fn();
  const editor = createMdEditor({ parent: host, markdown: "```host\nbody\n```",
    codeLanguages: [{ name: "host", load }], onError });
  onTestFinished(() => { editor.destroy(); host.remove(); });
  ensureSyntaxTree(editor.state, editor.state.doc.length, 5000);
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1));
  const signal = load.mock.calls[0]![0];
  expect(signal.aborted).toBe(false);
  editor.destroy();
  expect(signal.aborted).toBe(true);
  reject(new Error("late parser"));
  await delayed.catch(() => {});
  expect(onError).not.toHaveBeenCalled();
});

it.each(["not`safe", "mermaid"])("does not convert a code line into the unsupported language %s", name => {
  const { editor } = setup([{ name, load: vi.fn() }], name);
  expect(enterNewFence(editor.state)).toBeNull();
});
