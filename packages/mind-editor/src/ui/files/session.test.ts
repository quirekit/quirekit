import { expect, it, vi } from "vitest";
import { createMindMapTemplate } from "@quirekit/mind-map";
import { mindEditorTranslator } from "../../locale/resolve";
import { initialMindEditorState } from "../structure";
import { createMindFileSession, initialMindFileState } from "./session";
import { createMindTemplateCatalog, localizeMindTemplates, mindTemplateGallery, mindEditorImportFeedback, mindEditorSheetItems } from "./catalog";

const doc = createMindMapTemplate("project");
const t = mindEditorTranslator("en");

/** @returns Controlled import lifetime and recorded document actions. */
function files() {
  const editor = {getState:vi.fn(() => initialMindEditorState(doc)), replaceDocument:vi.fn(async () => {}),fit:vi.fn(async () => {})};
  const close = vi.fn();
  let state = initialMindFileState();
  const session = createMindFileSession({editor,locale:"en",close},next => { state = next; });
  return {editor, session, close, get state() { return state; }};
}

it("imports a single canvas directly and releases its source before showing localized feedback", async () => {
  const {session,editor,close} = files();
  await session.open(new File([JSON.stringify(doc)], "draft.json"));
  expect(editor.replaceDocument).toHaveBeenCalledWith(doc);
  expect(editor.fit).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
  expect(close.mock.calls[0]?.[0]).not.toHaveProperty("sheets");
  expect(mindEditorImportFeedback(close.mock.calls[0]?.[0], t).success?.description).toBe(t("importUndo"));
  await session.apply(doc);
  expect(editor.replaceDocument).toHaveBeenCalledOnce();
});

it("requires an explicit canvas choice and keeps all original conversion warnings", async () => {
  const host = files();
  const data = ["First","Second"].map(id => ({id,title:id,rootTopic:{id:id+"-root",title:id},extra:true}));
  await host.session.open(new File([JSON.stringify(data)],"content.json"));
  expect(host.editor.replaceDocument).not.toHaveBeenCalled();
  expect(mindEditorSheetItems(host.state.pending,t)[1]?.label).toContain("Second");
  await host.session.chooseSheet(1);
  expect(host.editor.replaceDocument).toHaveBeenCalledWith(expect.objectContaining({root:expect.objectContaining({text:"Second"})}));
  const outcome = mindEditorImportFeedback(host.close.mock.calls[0]?.[0],t);
  expect(outcome.differences.some(item => item.path.includes("extra"))).toBe(true);
  expect(outcome.success).toBeUndefined();
});

it("does not write after teardown or revoked permissions, or fit a replaced editor", async () => {
  const file = new File([JSON.stringify(doc)],"entry.json");
  const a = files(), b = files(), c = files();
  const read = a.session.open(file);
  a.session.dispose();
  await read;
  expect(a.editor.replaceDocument).not.toHaveBeenCalled();
  b.editor.getState.mockReturnValueOnce(initialMindEditorState(doc)).mockReturnValue(initialMindEditorState(doc,true));
  await b.session.open(file);
  expect(b.editor.replaceDocument).not.toHaveBeenCalled();
  expect(b.state.message).toBe(t("importUnavailable"));
  b.session.dismissError();
  expect(b.close).toHaveBeenCalledOnce();
  const loaded = c.session.apply(doc);
  c.session.dispose();
  await loaded;
  expect(c.editor.fit).not.toHaveBeenCalled();
});

it("keeps stable source identities while localizing, filtering and clearing the gallery", () => {
  const raw = createMindTemplateCatalog();
  const en = localizeMindTemplates(raw,"en");
  expect(en[0]?.document).toBe(raw[0]?.document);
  const target = en[0]!;
  const results = mindTemplateGallery(en,target.category," " + target.title.toUpperCase() + " ", t);
  expect(results.byId.get(target.id)).toBe(target);
  expect(mindTemplateGallery(en,"all","no-such-template-456",t).presets).toEqual([]);
});
