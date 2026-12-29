// @vitest-environment happy-dom
import { Extension, type QuireJSONContent } from "@quirekit/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createClassicEditor } from ".";
import type { ClassicEditorOpenDocumentContext, ClassicEditorOptions, ClassicEditorPlugin } from "../types";

vi.mock("./document-fonts", () => ({
  createClassicEditorDocumentFontReadiness: () => ({
    update: () => undefined, destroy: () => undefined,
    resolveFamily: (family: string) => Promise.resolve({ requestedFamily: family, renderedFamily: null, status: "fallback", source: "fallback" })
  }),
  gateClassicEditorFirstPaint: () => () => undefined,
  preloadClassicDocumentFonts: async () => undefined,
  releaseClassicInitialRender: () => undefined
}));

const cleanups: (() => void)[] = [];
const now = new Date("2026-12-28T10:20:30Z");

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
});

/** @param text - Paragraph text. @returns One-paragraph document. */
function documentOf(text: string): QuireJSONContent {
  return { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] };
}

/** @returns Plugin that stamps the opening time into the first paragraph, and its recorded calls. */
function stampPlugin() {
  const calls: ClassicEditorOpenDocumentContext[] = [];
  const plugin: ClassicEditorPlugin = {
    id: "open-fixture",
    openDocument(document, context) {
      calls.push(context);
      return context.editable && !context.collaborative ? documentOf(`opened ${context.now().toISOString()}`) : document;
    }
  };
  return { plugin, calls };
}

/** @param options - Instance options. @returns Mounted instance. */
function mount(options: ClassicEditorOptions) {
  const root = document.createElement("div");
  document.body.append(root);
  const instance = createClassicEditor({ webFonts: false, now: () => now, ...options });
  cleanups.push(() => instance.destroy());
  instance.mount(root);
  return instance;
}

describe("preparing opened documents", () => {
  it("opens the prepared document without a transaction or undo step", () => {
    const { plugin, calls } = stampPlugin();
    const instance = mount({ document: documentOf("stored"), plugins: [plugin] });
    expect(instance.editor!.state.doc.textContent).toBe("opened 2026-12-28T10:20:30.000Z");
    expect(calls).toEqual([expect.objectContaining({ editable: true, collaborative: false })]);
    expect(instance.editor!.can().undo()).toBe(false);
  });

  it("prepares a replacement document but not a remount of the live one", () => {
    const { plugin, calls } = stampPlugin();
    const instance = mount({ document: documentOf("stored"), plugins: [plugin] });
    instance.update({ features: { table: false } });
    expect(calls).toHaveLength(1);
    instance.update({ document: documentOf("replacement") });
    expect(calls).toHaveLength(2);
    expect(instance.editor!.state.doc.textContent).toContain("opened");
  });

  it("reports read-only and collaborative sessions", () => {
    const { plugin, calls } = stampPlugin();
    mount({ document: documentOf("stored"), plugins: [plugin], editable: false });
    const shared = Extension.create({ name: "collaborationSteps" });
    const kit = Extension.create({ name: "sharedKit", addExtensions: () => [shared] });
    const instance = mount({ document: documentOf("stored"), plugins: [plugin], extensions: [kit] });
    expect(calls.map(call => [call.editable, call.collaborative])).toEqual([[false, false], [true, true]]);
    expect(instance.editor!.state.doc.textContent).toBe("stored");
  });

  it("prepares imported files before they are committed", async () => {
    const { plugin, calls } = stampPlugin();
    const instance = mount({ document: documentOf("stored"), plugins: [plugin] });
    await instance.importDocument("json", { data: JSON.stringify(documentOf("file")), fileName: "file.json" });
    expect(calls).toHaveLength(2);
    expect(instance.editor!.state.doc.textContent).toBe("opened 2026-12-28T10:20:30.000Z");
    expect(instance.editor!.can().undo()).toBe(false);
  });
});

describe("openClassicSessionDocument", () => {
  it("opens host content through session plugins and reads the collaboration extension", async () => {
    const { openClassicSessionDocument } = await import("./document-open");
    const { plugin, calls } = stampPlugin();
    const opened = openClassicSessionDocument(documentOf("start"), [plugin], { now: () => now, editable: true, extensions: [] });
    expect(opened?.content?.[0]?.content?.[0]?.text).toBe(`opened ${now.toISOString()}`);
    const shared = Extension.create({ name: "collaborationSteps" });
    const kept = documentOf("shared");
    expect(openClassicSessionDocument(kept, [plugin], { now: () => now, editable: true, extensions: [Extension.create({ name: "kit", addExtensions: () => [shared] })] })).toBe(kept);
    expect(calls.at(-1)?.collaborative).toBe(true);
    expect(openClassicSessionDocument(undefined, [plugin], { editable: true, extensions: [] })).toBeUndefined();
  });
});
