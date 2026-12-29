import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createFlowchart } from "@quirekit/flowchart";
import { QuireFlowEditor } from "./editor";

describe("Native flowchart workspace", () => {
  it("projects the shape catalog, surface and actions before the graph mounts", () => {
    const page = renderToStaticMarkup(createElement(QuireFlowEditor, { document: createFlowchart(), locale: "en", renderActions: () => "Save graph" }));
    expect(page).toContain("Flowchart");
    expect(page).toContain("Save graph");
    expect(page).toContain("Search shapes");
    expect(page).toContain("qk-flow-editor__palette");
    expect(page).toContain("qk-flow-editor__surface");
    expect(page).toContain("Shortcuts and gestures");
  });

  it("keeps the edit toolbar for embedded editors and removes authoring surfaces in presentation mode", () => {
    const props = { document: createFlowchart(), locale: "zh-CN", header: false };
    const page = renderToStaticMarkup(createElement(QuireFlowEditor, props));
    expect(page).not.toContain("qk-flow-editor__header");
    expect(page).toContain("qk-flow-editor__toolbar");
    expect(page).toContain("搜索图形");
    const presentation = renderToStaticMarkup(createElement(QuireFlowEditor, { ...props, mode: "presentation" }));
    expect(presentation).not.toContain("qk-flow-editor__toolbar");
    expect(presentation).not.toContain("qk-flow-editor__palette");
    expect(presentation).toContain("qk-flow-editor__footer");
  });
});
