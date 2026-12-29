import { expect, it, vi } from "vitest";
import type { MindMapEditor } from "@quirekit/mind-map-simple";
import { mindEditorTranslator } from "../../locale/resolve";
import { mindDialogActions } from "./actions";

it("restores failed writes to selected topics, with older single-topic hosts still supported", () => {
  const {preserveSelection} = mindDialogActions(mindEditorTranslator("en"));
  const getState = vi.fn(), select = vi.fn(), selectTopics = vi.fn(), selectAnnotation = vi.fn();
  const editor = {getState,select,selectAnnotation,getSelectedTopicIds:() => ["a","b"]};
  getState.mockReturnValue({selectedCount:0,selectedId:null});
  getState.mockReturnValueOnce({selectedCount:1,selectedId:"a"});
  preserveSelection(editor as unknown as MindMapEditor)();
  expect(select).toHaveBeenCalledWith("a",false);
  getState.mockReturnValueOnce({selectedCount:2,selectedId:"a"});
  preserveSelection({...editor,selectTopics} as unknown as MindMapEditor)();
  expect(selectTopics).toHaveBeenCalledWith(["a","b"],false);
  getState.mockReturnValueOnce({selectedCount:0,selectedAnnotation:{id:"edge"}});
  preserveSelection(editor as unknown as MindMapEditor)();
  expect(selectAnnotation).toHaveBeenCalledWith("edge");
  expect(select).toHaveBeenCalledOnce();
});
