import { expect, it } from "vitest";
import { createMindMapDocument } from "@quirekit/mind-map";
import { exportMindMapText, importMindMapText } from "@quirekit/mind-map/text";
import { updateScene } from "../../model/scene";
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { topicsToItems } from "./layout";
import { itemsToTopics } from "./outline";

it("round trips nested markdown through a linked board with literal text, branches and long captions", () => {
  const source = "# 方案\n- 需求\n  - 微信登录\n  - " + "结果".repeat(60) + "\n- 验收";
  const doc = importMindMapText(source, "markdown").document;
  const items = updateScene(createWhiteboardDocument("board").scene, topicsToItems([doc])).elements;
  expect(items.filter((e) => e.type === "arrow")).toHaveLength(4);
  const shapes = items.filter((e) => e.type === "rectangle");
  for (const box of shapes) {
    const caption = items.find((e) => e.containerId === box.id)!;
    expect(caption.height).toBeLessThanOrEqual(box.height);
    for (const other of shapes)
      if (other !== box && other.x === box.x) expect(other.y >= box.y + box.height || box.y >= other.y + other.height).toBe(true);
  }
  expect(exportMindMapText(itemsToTopics(items, "page")!, "markdown").text.trim()).toBe(source);
  expect(
    itemsToTopics(
      items.filter((e) => e.type === "text" && e.originalText === "验收"),
      "page"
    )?.root.text
  ).toBe("验收");
  expect(itemsToTopics([], "page")).toBeUndefined();
});

it("retains every caption once for a cycle and an unrelated root", () => {
  const items = topicsToItems([
    createMindMapDocument({ text: "a", children: [{ text: "b", children: [] }] }),
    createMindMapDocument({ text: "c", children: [] })
  ]);
  const arrow = items.find((e) => e.type === "arrow")!;
  const map = itemsToTopics(
    [...items, { ...arrow, id: "return", startBinding: arrow.endBinding!, endBinding: arrow.startBinding! }],
    "board"
  )!;
  expect(exportMindMapText(map, "outline").text.trim().split(/\s+/).sort()).toEqual(["a", "b", "board", "c"]);
});
