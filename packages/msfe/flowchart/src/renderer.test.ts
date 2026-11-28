// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import { createMsfeEditor, type MsfeEditor } from "@quirekit/msfe-core";
import { createFlowchartEmbed, serializeFlowchart } from "@quirekit/flowchart";
import { MsfeFlowchart } from "./extension";
import { flowchartPreview } from "./renderer";
import { flowchartMarkdown } from "./source";

const editors: MsfeEditor[] = [];
afterEach(() => { editors.splice(0).forEach(editor => editor.destroy()); document.body.replaceChildren(); });

it("draws a flowchart stored without a preview after the preview is built, without saving the drawing", async () => {
  const flow = createFlowchartEmbed("missing-preview"), source = `before\n\n${flowchartMarkdown(flow)}\n\nafter`;
  const parent = document.body.appendChild(document.createElement("div"));
  const editor = createMsfeEditor({ parent, markdown: source, extensions: [MsfeFlowchart] });
  editors.push(editor);
  // Previews are built while the editor view is constructed, when a renderer reading the editor would throw.
  let ready = false;
  const render = async (graph: typeof flow.document) => {
    if (!ready) throw new Error("editor-not-mounted");
    return { source: serializeFlowchart(graph), dataUrl: "data:image/png;base64,AAAA", width: 4, height: 3 };
  };
  const dom = document.createElement("div");
  flowchartPreview(editor, null, undefined, render)({ dom, props: { flow, range: { from: 8, to: 8 + flowchartMarkdown(flow).length }, readOnly: false }, host: undefined, scope: undefined as never, requestMeasure() {} });
  ready = true;
  await new Promise(resolve => setTimeout(resolve, 0));
  const image = dom.querySelector("img")!;
  expect(image.hidden).toBe(false);
  expect(image.getAttribute("src")).toBe("data:image/png;base64,AAAA");
  expect(editor.getMarkdown()).toBe(source);
});
