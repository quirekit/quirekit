// @vitest-environment happy-dom
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { getMdView } from "@quirekit/md-editor";
import { MdEditor } from "../editor";
import type { MdEditorView } from "../types";

it("projects native task and code controls and changes view without replacing the source", async () => {
  Object.defineProperty(document, "fonts", { configurable: true, value: Object.assign(new EventTarget(), { ready: Promise.resolve() }) });
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host), editors: MsfeEditor[] = [];
  const markdown = "# Heading\n\n- [ ] Write this\n\n```ts\nlet x = 1;\n```\n\nEnd";
  /** @param view - One projection of the same source. @param readOnly - Independent host permission.
   * @param layout - Workspace or embedded document. */
  function show(view: MdEditorView, readOnly = false, layout: "document" | "embedded" = "document"): void {
    root.render(createElement(MdEditor, { markdown, view, readOnly, layout, viewControls: layout === "document", locale: "en", onReady: editor => { editors.push(editor); } }));
  }
  try {
    show("document");
    await vi.waitFor(() => expect(editors).toHaveLength(1));
    const editor = editors[0]!;
    expect(getMdView(editor)).toBe("document");
    await vi.waitFor(() => expect(host.querySelector(".qk-prose-task-marker[data-qk-not-prose]")).toBeTruthy());
    expect(host.querySelector('.cm-content select:not([aria-hidden="true"])')).toBeNull();
    expect(host.querySelector('.cm-content [role="combobox"]')).toBeTruthy();
    expect(host.querySelector(".md-editor__toolbar [role=toolbar]")).toBeTruthy();
    show("source");
    await vi.waitFor(() => expect(getMdView(editor)).toBe("source"));
    show("reading");
    await vi.waitFor(() => expect(host.querySelector("[data-md-reading]")?.textContent).toContain("Heading"));
    expect(host.querySelector("[data-md-reading] [contenteditable=true]")).toBeNull();
    expect(editor.state.readOnly).toBe(false);
    expect(getMdView(editor)).toBe("source");
    show("reading", true);
    await vi.waitFor(() => expect(editor.state.readOnly).toBe(true));
    expect(editor.run(() => ({ changes: { from: 0, insert: "blocked" } })).ok).toBe(false);
    show("preview");
    await vi.waitFor(() => expect(getMdView(editor)).toBe("preview"));
    expect(editor.state.readOnly).toBe(false);
    expect(editors).toHaveLength(1);
    expect(editor.getMarkdown()).toBe(markdown);
    expect(editor.run(() => ({ changes: { from: 0, insert: "Draft " } })).ok).toBe(true);
    const surface = host.querySelector(".md-editor.bg-qk-surface-page");
    show("document", false, "embedded");
    await vi.waitFor(() => expect(surface?.getAttribute("data-layout")).toBe("embedded"));
    expect(surface?.contains(editor.element)).toBe(true);
    expect(editor.getMarkdown()).toBe("Draft " + markdown);
    expect(editors).toHaveLength(1);
  } finally { root.unmount(); host.remove(); }
  expect(editors[0]?.scope.disposed).toBe(true);
});
