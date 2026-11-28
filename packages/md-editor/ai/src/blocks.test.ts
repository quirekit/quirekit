// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import { createMdEditor } from "@quirekit/md-editor";
import { MsfeAi, createMsfeDocumentSdk } from "@quirekit/msfe-ai";

const editors: ReturnType<typeof createMdEditor>[] = [];
afterEach(() => { editors.splice(0).forEach(editor => editor.destroy()); document.body.replaceChildren(); });

it("lists the product's blocks beyond plain Markdown to the model and writes them as source", async () => {
  const parent = document.body.appendChild(document.createElement("div"));
  const editor = createMdEditor({ parent, markdown: "开头。", extensions: [MsfeAi] });
  editors.push(editor);
  const sdk = createMsfeDocumentSdk(editor, { documentId: "doc" });
  const description = sdk.tools().find(tool => tool.name === "document_edit")!.description;
  for (const name of ["Callout", "Collapsible block", "Highlight", "Definition list", "Formula", "Footnote"]) expect(description).toContain(`- ${name}:`);
  expect(description).toContain("::: highlight {emoji=📌 color=orange}");
  expect(description).not.toMatch(/Callout: [^\n]*\bhighlight\b/u);
  expect(sdk.instructions()).toContain("a note, tip or warning as its callout");
  const request = sdk.captureRequest();
  const result = await sdk.invoke({ toolName: "document_edit", operationId: "x", requestId: request.id,
    input: { operations: [{ op: "insert", after: "b1", blocks: ["::: warning 注意\n先备份数据。\n:::", "::: highlight {emoji=💡 color=blue}\n要点。\n:::"] }] } });
  expect(result.summary).toContain("Applied 1 operation(s).");
  expect(editor.getMarkdown()).toBe("开头。\n\n::: warning 注意\n先备份数据。\n:::\n\n::: highlight {emoji=💡 color=blue}\n要点。\n:::");
});
