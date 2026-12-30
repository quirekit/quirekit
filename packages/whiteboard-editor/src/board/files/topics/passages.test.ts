import { expect, test } from "vitest";
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { exportMindMapText } from "@quirekit/mind-map/text";
import { importXmindFile, exportXmindFile } from "@quirekit/mind-map/xmind";
import { createItem } from "../../model/objects";
import { passageMap } from "./passages";

test("export only confirmed text, by page and reading position, without following or copying sources", async () => {
  const scene = createWhiteboardDocument("book").scene;
  const plain = { ...createItem("text", { x: 0, y: 0 }), text: "private" };
  const source = { version: 1, items: [{ id: "old-ink", version: 2, nonce: 1 }] };
  const label = { ...plain, originalText: "Review", customData: { quirekitSource: source } };
  const first = { id: "one", title: "Planning", scene: { ...scene, elements: [
    plain, { ...label, y: 42, originalText: "Next" }, { ...label, x: 40 }, { ...label, originalText: "Start" },
    { ...label, originalText: "hidden", isDeleted: true }, { ...plain, customData: { quirekitSource: {} } }
  ] } };
  const second = { id: "two", title: "private", scene: { ...scene, elements: [plain] } };
  const third = { id: "three", title: "", scene: { ...scene, elements: [{ ...label, originalText: "确认" }] } };
  expect(passageMap([second], true)).toBeUndefined();
  const pages = [first, second, third];
  const before = structuredClone(pages);
  const doc = passageMap(pages, true)!;
  const markdown = "# Whiteboard notes\n- Planning\n  - Start\n  - Review\n  - Next\n- Page 3\n  - 确认";
  expect(exportMindMapText(doc, "markdown").text.trim()).toBe(markdown);
  const result = await importXmindFile((await exportXmindFile(doc)).bytes);
  expect(exportMindMapText(result.sheets[0]!.document, "markdown").text.trim()).toBe(markdown);
  expect(pages).toEqual(before);
});
