// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { createBlockEditor } from "../runtime/create";
import { bindRichContentViews } from "./views";
import { blockAttachmentPresentation } from "../attachments/presentation";
import type { RichContentEntry } from "./types";

it("publishes one file batch, updates only the changed node and rejects a stale toolbar", async () => {
  const file = {id:"file-a",name:"checklist.txt",src:"data:text/plain;base64,aGVsbG8=",mime:"text/plain",size:5};
  const instance = createBlockEditor({
    preset:{image:false,dataView:false,textDiagram:false,mindMap:false,flowchart:false,whiteboard:false},
    content:{type:"doc",content:[...Array.from({length:32}, (_,i) => ({type:"blockAsset",attrs:{items:[file],caption:String(i)}})),{type:"paragraph"}]}
  });
  const root = document.createElement("div");
  document.body.append(root);
  const counts: number[] = [], changes: number[] = [];
  const editor = instance.editor;
  let entries: readonly RichContentEntry[] = [];
  const dispose = bindRichContentViews(editor, views => { counts.push(views.length); entries = views; });
  try {
    instance.mount(root);
    await Promise.resolve();
    expect(counts).toEqual([32]);
    entries.forEach((entry, index) => entry.subscribe(() => changes.push(index)));
    const surface = entries[3]!.surface, node = surface.snapshot();
    const actions = blockAttachmentPresentation(surface, node, true);
    editor.commands.command(({tr}) => {
      tr.setNodeAttribute(surface.position()!, "caption", "Changed");
      return true;
    });
    await Promise.resolve();
    expect(changes).toEqual([3]);
    expect(counts).toEqual([32]);
    const updated = editor.state.doc;
    actions.execute("delete");
    actions.execute("view:inline");
    expect(editor.state.doc).toBe(updated);
    expect(surface.snapshot().attrs.caption).toBe("Changed");
  } finally {
    dispose();
    instance.destroy();
    root.remove();
  }
  await Promise.resolve();
  expect(counts).toEqual([32]);
});
