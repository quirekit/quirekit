import { expect, it, vi } from "vitest";
import { createEditor } from "@quirekit/core";
import { ClassicEditorKit } from "../../kit";
import { createClassicTextPanel } from "./session";

it("combines formatting fields into a selection-only snapshot and keeps document actions transactional", () => {
  const editor = createEditor({extensions:[ClassicEditorKit],content:{type:"doc",content:[
    {type:"paragraph",content:[{type:"text",text:"Alpha Beta"}]}
  ]}});
  editor.commands.setTextSelection({from:1,to:6});
  const controller = createClassicTextPanel(editor,() => "en");
  const change = vi.fn();
  const release = controller.subscribe(change);
  try {
    const first = controller.snapshot();
    editor.dispatchTransaction(editor.state.pm.tr);
    expect(change).not.toHaveBeenCalled();
    expect(controller.snapshot()).toBe(first);
    controller.setSpacing("2.5");
    expect(controller.snapshot().spacing).toBe(2.5);
    controller.setCase("smallCaps",true);
    expect(controller.snapshot().value("textStyle","smallCaps")).toBe(true);
    controller.setUnderline("double");
    expect(controller.snapshot().value("underline","underlineType")).toBe("double");
    editor.setEditable(false);
    const before = editor.state.doc;
    controller.setCase("smallCaps",false);
    controller.setSpacing("0");
    expect(editor.state.doc).toBe(before);
    release();
    change.mockClear();
    editor.setEditable(true);
    expect(change).not.toHaveBeenCalled();
  } finally {
    editor.destroy();
  }
});
