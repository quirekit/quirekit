import { expect, it, vi } from "vitest";
import { createBlockEditor } from "../index";
import { blockTemplateGallery, initialBlockTemplates, updateBlockTemplates, blockTemplateSubmit } from "./session";

it("captures local recipes without localizing authored text and keeps them on rejected writes", () => {
  const instance = createBlockEditor({content:{type:"doc", content:[
    {type:"paragraph",content:[{type:"text",text:"模板名称"}]}
  ]}});
  const {editor} = instance;
  const request = {kind:"template",doc:editor.state.doc,range:{from:1,to:1}} as const;
  const storage: Storage = {length:0, key:() => null, getItem:() => null, setItem:vi.fn(), removeItem:vi.fn(), clear:vi.fn()};
  const initial = {...initialBlockTemplates(editor),storage};
  const saved = updateBlockTemplates(editor,request,initial,{save:"  会议记录  "});
  expect(saved.custom).toHaveLength(1);
  const gallery = blockTemplateGallery(editor,saved,text => "EN " + text);
  expect(gallery.items.at(-1)).toMatchObject({label:"会议记录",description:"EN 我的模板",lines:["模板名称"]});
  expect(gallery.content()?.[0]?.content?.[0]?.text).toBe("模板名称");
  expect(gallery.content()).not.toBe(gallery.content());
  storage.setItem = () => { throw new DOMException("Quota exceeded","QuotaExceededError"); };
  const rejected = updateBlockTemplates(editor,request,saved,{remove:saved.selected!});
  expect(rejected.error).toBe("本地模板无法保存，请重试");
  expect(rejected.selected).toBe(saved.selected);
  expect(rejected.custom).toBe(saved.custom);
  instance.destroy();
});

it("reserves composition keys for the input and only commits non-empty names", () => {
  const enter = {key:"Enter",keyCode:13,isComposing:false,preventDefault:vi.fn()};
  expect(blockTemplateSubmit({...enter,isComposing:true},"会议")).toBe(false);
  expect(blockTemplateSubmit({...enter,keyCode:229},"计划")).toBe(false);
  expect(enter.preventDefault).not.toHaveBeenCalled();
  expect(blockTemplateSubmit(enter,"  ")).toBe(false);
  expect(blockTemplateSubmit(enter," Project ")).toBe(true);
  expect(enter.preventDefault).toHaveBeenCalledTimes(2);
});
