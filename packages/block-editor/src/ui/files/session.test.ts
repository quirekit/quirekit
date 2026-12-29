// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { createBlockEditor } from "../../index";
import { createBlockFileSession } from "./session";
import type { BlockFileState } from "./types";

it.each(["title","document","permission","input"])("ignores a pending file if the %s changed", async change => {
  const instance = createBlockEditor({ content: { type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Before"}]}] } });
  try {
    const editor = instance.editor;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".txt";
    const file = new File(["Replace"],"note.txt");
    let release!: (text: string) => void;
    const pending = new Promise<string>(resolve => { release = resolve; });
    vi.spyOn(file,"text").mockReturnValue(pending);
    Object.defineProperty(input,"files",{value:[file]});
    const host = {editor,input:input as HTMLInputElement | null,editable:true,title:"Before",feedback:vi.fn(),rename:vi.fn()};
    const states: BlockFileState[] = [];
    const session = createBlockFileSession(() => host,state => states.push(state));
    session.choose();
    const work = session.confirm();
    await session.confirm();
    expect(file.text).toHaveBeenCalledOnce();
    expect(states).toEqual([{busy:false,pending:{name:"note.txt",backup:false}},{busy:true}]);
    if (change === "input") host.input = null;
    else if (change === "document") editor.commands.insertContent("Changed");
    else if (change === "title") host.title = "Changed";
    else host.editable = false;
    const before = editor.getJSON();
    release("Replace");
    await work;
    expect(editor.getJSON()).toEqual(before);
    expect(host.rename).not.toHaveBeenCalled();
    if (change === "input") expect(host.feedback).not.toHaveBeenCalled();
    else {
      expect(host.feedback).toHaveBeenCalledWith("读取期间文档已变化，请重新导入");
      expect(states.at(-1)).toEqual({busy:false});
    }
  } finally { instance.destroy(); }
});
