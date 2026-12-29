import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MdEditor } from "./editor";
import { MdProse } from "./reader";

describe("React Markdown workspace", () => {
  it("uses product callouts and inert embedded previews in reading mode", () => {
    const diagram = { type: "quirekit-flowchart-embed", version: 1, id: "read", title: "Exhibit",
      document: { format: "quirekit-flowchart", version: 1, revision: 0, nodes: [], edges: [] },
      preview: { dataUrl: "data:image/png;base64,AAAA", width: 10, height: 20 } };
    const content = ["::: highlight {emoji=🔥 color=red}", "Review", ":::", "",
      "```quirekit-flowchart", JSON.stringify(diagram), "```"].join("\n");
    const html = renderToStaticMarkup(createElement(MdProse, { content, locale: "en" }));
    expect(html).toContain('data-qk-prose-highlight="red"');
    expect(html).toContain("🔥");
    expect(html).toContain('data-qk-flowchart="true"');
    expect(html).toContain('alt="Exhibit"');
    expect(html).not.toContain('"nodes"');
  });

  it("opens the product document view and offers all four projections", () => {
    const page = renderToStaticMarkup(createElement(MdEditor, { markdown: "# Hello", locale: "en" }));
    expect(page).toContain('data-layout="document"');
    expect(page).toContain("Document");
    expect(page).toContain("Live preview");
    expect(page).toContain("Source");
    expect(page).toContain("Reading");
    expect(page).toContain("Read only");
  });
});
