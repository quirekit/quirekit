// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { createBlockEditor } from "../runtime/create";
import { bindBlockContainers } from "./host";
import type { BlockContainerEntry, BlockContainerTarget } from "./types";

it("publishes retained headers once per batch and revokes a stale settings draft", async () => {
  const instance = createBlockEditor({
    preset:{image:false,dataView:false,textDiagram:false,mindMap:false,flowchart:false,whiteboard:false},
    content:{type:"doc",content:Array.from({length:32},(_,index) => ({
      type:"blockContainer", attrs:{kind:"note",title:String(index)}, content:[{type:"paragraph",content:[{type:"text",text:"Body"}]}]
    }))}
  });
  const editor = instance.editor;
  const root = document.createElement("div"), form = document.createElement("div");
  document.body.append(root);
  const counts: number[] = [], changes: number[] = [];
  let entries: readonly BlockContainerEntry[] = [];
  const drafts: (BlockContainerTarget | null)[] = [];
  const host = bindBlockContainers(editor, () => form, next => {
    counts.push(next.length); entries = next;
  }, next => drafts.push(next));
  try {
    instance.mount(root);
    await Promise.resolve();
    expect(counts).toEqual([32]);
    expect(entries[0]!.surface.header.childElementCount).toBe(0);
    entries.forEach((entry,index) => entry.subscribe(() => changes.push(index)));
    host.open(0);
    expect(drafts.at(-1)?.position).toBe(0);
    editor.commands.setTextSelection(2);
    expect(drafts.at(-1)).toBeNull();
    host.apply({title:"stale"});
    expect(editor.state.doc.firstChild?.attrs.title).toBe("0");
    host.open(0);
    host.apply({title:"Current"});
    await Promise.resolve();
    expect(changes).toEqual([0]);
    expect(counts).toEqual([32]);
    expect(editor.state.doc.firstChild?.attrs.title).toBe("Current");
    host.open(0);
    instance.unmount();
    expect(drafts.at(-1)).toBeNull();
  } finally {
    host.dispose();
    instance.destroy();
    root.remove();
  }
  await Promise.resolve();
  expect(counts).toEqual([32]);
});
