import { expect, it, vi } from "vitest";
import { createMindMapTemplate } from "@quirekit/mind-map";
import { initialMindEditorState } from "../structure";
import { createMindOutline, initialMindOutline, mindOutlinePage } from "./outline";

/** @returns A searchable source large enough for paging and a hidden branch. */
function source() {
  const entries = Array.from({length:103},(_,index) => ({
    id:String(index),text:"Topic " + index,parentId:index ? "0" : null,hidden:!!index,depth:index ? 1 : 0,free:false,collapsed:index === 0
  }));
  const data = initialMindEditorState(createMindMapTemplate("project"));
  const editor = {
    getState:vi.fn(() => data),getOutline:vi.fn(() => entries),execute:vi.fn(async () => {}),select:vi.fn(() => true),
    setTopicText:vi.fn(async () => {}),reveal:vi.fn(async () => true),focus:vi.fn()
  };
  let state = initialMindOutline();
  const host = {editor,tree:null,report:vi.fn(),command:vi.fn()};
  const outline = createMindOutline(host,next => { state = next; });
  outline.refresh(1);
  return {editor,host,outline,data,get state() { return state; }};
}

it("indexes on source changes and pages through matches across both search directions", async () => {
  const owner = source();
  const {outline,editor,data} = owner;
  outline.search("topic");
  expect(mindOutlinePage(owner.state).results).toHaveLength(100);
  await outline.step(-1);
  expect(editor.reveal).toHaveBeenCalledWith("102",false);
  expect(mindOutlinePage(owner.state).results).toHaveLength(3);
  await outline.step(1);
  expect(owner.state.page).toBe(0);
  outline.refresh(1);
  expect(editor.getOutline).toHaveBeenCalledOnce();
  editor.getState.mockReturnValue({...data,busy:true});
  outline.refresh(2);
  expect(editor.getOutline).toHaveBeenCalledOnce();
  editor.getState.mockReturnValue(data);
  outline.refresh(2);
  expect(editor.getOutline).toHaveBeenCalledTimes(2);
  editor.reveal.mockResolvedValueOnce(false);
  await outline.reveal("1");
  expect(owner.state.hidden).toBe(true);
  outline.search("");
  expect(owner.state.hidden).toBe(false);
});

it("routes inline editing through the host and ignores stale or read-only edits", async () => {
  const owner = source();
  const {outline,editor,data} = owner;
  editor.getState.mockReturnValue({...data,selectedId:"2",selectedCount:1});
  outline.expand([]);
  outline.context("edit-text");
  expect(owner.state.expanded).toEqual(["0"]);
  expect(owner.state.renaming).toBe("2");
  outline.draft("New title");
  outline.commit();
  outline.commit();
  expect(editor.setTopicText).toHaveBeenCalledExactlyOnceWith("2","New title");
  await outline.run("remove");
  expect(editor.select).toHaveBeenCalledWith("1",false);
  outline.rename("1");
  outline.draft("Discarded");
  editor.getState.mockReturnValue({...data,readOnly:true});
  outline.commit();
  expect(editor.setTopicText).toHaveBeenCalledOnce();
  outline.dispose();
  await outline.reveal("1");
  expect(editor.reveal).not.toHaveBeenCalled();
});
