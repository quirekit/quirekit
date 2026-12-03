import { Type } from "typebox";
import { describe, expect, it } from "vitest";
import { createTestDocument } from "../testing/fixtures";
import { createDocumentPiTools } from "./adapter";

describe("document Pi tools", () => {
  it("rejects arguments with the SDK's explanation before Pi's own schema check", () => {
    const fixture = createTestDocument();
    const document = { ...fixture.document, checkInput: () => "Tool arguments do not match the declared schema: /operations/59 must have required properties text. Nothing was changed." };
    const [tool] = createDocumentPiTools(document, "session", "run", "request-1", new AbortController().signal);
    expect(() => tool!.prepareArguments!({ operations: [] })).toThrow("/operations/59 must have required properties text");
  });

  it("passes arguments the SDK accepts through unchanged", () => {
    const fixture = createTestDocument();
    const [tool] = createDocumentPiTools(fixture.document, "session", "run", "request-1", new AbortController().signal);
    const args = { value: "x" };
    expect(tool!.prepareArguments!(args)).toBe(args);
  });

  it("advertises the compact schema while checking the full SDK arguments", () => {
    const fixture = createTestDocument();
    const modelParameters = Type.Object({ value: Type.Unknown() });
    const document = {
      ...fixture.document,
      tools: () => fixture.document.tools().map(tool => ({ ...tool, modelParameters })),
      checkInput: () => "The SDK requires a text value."
    };
    const [tool] = createDocumentPiTools(document, "session", "run", "request-1", new AbortController().signal);
    expect(tool!.parameters).toBe(modelParameters);
    expect(() => tool!.prepareArguments!({ value: 42 })).toThrow("requires a text value");
  });

  it("offers tools that answer with pictures only to models that see images, and passes the pictures on", async () => {
    const fixture = createTestDocument(async () => ({ value: { slides: ["s1"] }, summary: "Pictures follow.", images: [{ data: "AAAA", mimeType: "image/png" }] }));
    const look = { name: "slide_look", label: "Look", description: "Look.", effect: "read" as const, images: true, parameters: fixture.document.tools()[0]!.parameters };
    const document = { ...fixture.document, tools: () => [...fixture.document.tools(), look] };
    expect(createDocumentPiTools(document, "session", "run", "request-1", new AbortController().signal).map(tool => tool.name)).toEqual(["document_edit"]);
    const tools = createDocumentPiTools(document, "session", "run", "request-1", new AbortController().signal, true);
    expect(tools.map(tool => tool.name)).toEqual(["document_edit", "slide_look"]);
    const result = await tools[1]!.execute("call-1", { value: "x" }, () => undefined, undefined as never, undefined as never, {} as never);
    expect(result.content).toEqual([{ type: "text", text: "Pictures follow." }, { type: "image", data: "AAAA", mimeType: "image/png" }]);
  });
});
