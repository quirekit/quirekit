import { expect, it, vi } from "vitest";
import { createMindMapDocument } from "@quirekit/mind-map";
import type { MindMapEditor } from "@quirekit/mind-map-simple";
import type { MindEditorDrafts } from "../runtime/drafts/types";
import { createMindEditorRecovery, mindRestoredPanel } from "./workspace";

it("reconciles current permissions and selects the root only on an admitted editable mount", async () => {
  let writable = false;
  const session = createMindEditorRecovery(vi.fn(), () => writable, vi.fn(), vi.fn());
  const editor = { getState: () => ({readOnly: true}), select: vi.fn(), setReadOnly: vi.fn() };
  const document = createMindMapDocument({text:"Mount", children:[]});
  const begin = () => session.begin(editor as unknown as MindMapEditor, {} as MindEditorDrafts, document, "Mount", undefined, {} as Document);
  await begin();
  session.finishMount(document.root.id);
  expect(editor.select).not.toHaveBeenCalled();
  session.detach();
  writable = true;
  session.finishMount(document.root.id);
  expect(editor.select).not.toHaveBeenCalled();
  await begin();
  session.finishMount(document.root.id);
  expect(editor.setReadOnly).toHaveBeenCalledWith(false);
  expect(editor.select).toHaveBeenCalledWith(document.root.id, false);
  session.detach();
});

it("reopens only the panel that owns the first pending workspace edit", () => {
  const relation = {kind:"relation" as const,id:"r",from:"a",to:"b",text:"caption"};
  expect(mindRestoredPanel({})).toBeUndefined();
  expect(mindRestoredPanel({details:[],annotations:[]})).toBeUndefined();
  expect(mindRestoredPanel({details:[],annotations:[relation]})).toBe("annotations");
  expect(mindRestoredPanel({details:[{ids:["a"],patch:{note:"detail"}}],annotations:[relation]})).toBe("details");
});
