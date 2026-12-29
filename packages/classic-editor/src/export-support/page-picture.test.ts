import { createEditor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { expect, it, vi } from "vitest";
import { drawClassicEditorPage } from "./page-picture";

/** @returns A document whose canvases record the text painted on them. */
function recordingDocument() {
  const canvases: { width: number; height: number; painted: string[] }[] = [];
  const ownerDocument = { createElement: () => {
    const canvas = { width: 0, height: 0, painted: [] as string[], getContext: () => context };
    const context = new Proxy({} as Record<string, unknown>, {
      get(target, key) {
        if (key === "measureText") return (text: string) => ({ width: Array.from(text).length * 8 });
        if (key === "fillText") return (text: string) => { canvas.painted.push(text); };
        return key in target ? target[String(key)] : () => undefined;
      },
      set(target, key, value) { target[String(key)] = value; return true; }
    });
    canvases.push(canvas);
    return canvas;
  } } as unknown as Document;
  return { ownerDocument, canvases };
}

it("draws a page that was never shown and leaves the editor alone", async () => {
  const editor = createEditor({ extensions: [StarterKit], content: { type: "doc",
    content: Array.from({ length: 120 }, (_, index) => ({ type: "paragraph", content: [{ type: "text", text: `Line${index}` }] })) } });
  const { ownerDocument, canvases } = recordingDocument();
  const options = { editor, media: { resolver: { resolve: vi.fn() } }, ownerDocument, maxEdge: 1280, signal: new AbortController().signal };
  const before = editor.state;
  await drawClassicEditorPage({ ...options, page: 0 });
  const first = canvases.at(-1)!;
  await drawClassicEditorPage({ ...options, page: 1 });
  const second = canvases.at(-1)!;
  expect(first.painted.join(" ")).toContain("Line0");
  expect(second.painted.join(" ")).not.toMatch(/Line0\b/u);
  expect(second.painted.length).toBeGreaterThan(5);
  expect(Math.max(second.width, second.height)).toBe(1280);
  expect(editor.state).toBe(before);
  await expect(drawClassicEditorPage({ ...options, page: 99 })).rejects.toThrow("no such page");
  editor.destroy();
});
