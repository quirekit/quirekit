import { expect, it } from "vitest";
import { createBlockEditor } from "../runtime/create";
import { createBlockAiDocument, createBlockAssistantOptions } from "./model";

it("reads the captured range and applies the approved change once through the editor history", async () => {
  const instance = createBlockEditor({ content: { type: "doc", content: [
    { type: "paragraph", content: [{ type: "text", text: "Annual report" }] }
  ] } });
  const { editor } = instance;
  const options = createBlockAssistantOptions(editor);
  expect(options.maxModelTurns).toBe(24);
  let review = false;
  const sdk = options.createDocument({documentKey:"annual-report",authorizeWrite:() => ({allowed:true,review})});
  try {
    editor.commands.setTextSelection({ from: 1, to: 7 });
    const { id: requestId } = sdk.captureRequest();
    editor.commands.setTextSelection(10);
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read", requestId, input: { selection: {} } });
    expect(read.value).toEqual({ text: "Annual" });
    const preview = new Promise<string>(resolve => sdk.subscribe(event => {
      if (event.type === "preview") resolve(event.preview.id);
    }));
    review = true;
    const change = sdk.invoke({ toolName: "document_edit", operationId: "edit", requestId,
      input: { operations: [{ op: "replace_selection", text: "Quarterly" }] } });
    const id = await preview;
    expect(editor.getText()).toBe("Annual report");
    await sdk.decidePreview(id, "approved");
    await change;
    expect(editor.getText()).toBe("Quarterly report");
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getText()).toBe("Annual report");
  } finally { sdk.destroy(); instance.destroy(); }
});

it("cannot apply a captured selection after another edit or while read only", async () => {
  const instance = createBlockEditor({ content: { type: "doc", content: [
    { type: "paragraph", content: [{ type: "text", text: "Original" }] }
  ] } });
  const { editor } = instance;
  const sdk = createBlockAiDocument(editor, () => false);
  try {
    editor.commands.setTextSelection({ from: 1, to: 9 });
    const { id: requestId } = sdk.captureRequest();
    const input = { operations: [{ op: "replace_selection", text: "New" }] };
    editor.commands.insertContentAt(1, "Other ");
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "stale", requestId, input })).rejects.toThrow();
    editor.commands.setTextSelection({ from: 1, to: 6 });
    const current = sdk.captureRequest();
    editor.setEditable(false);
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "locked", requestId: current.id, input })).rejects.toThrow();
    expect(editor.getText()).toBe("Other Original");
  } finally { sdk.destroy(); instance.destroy(); }
});
