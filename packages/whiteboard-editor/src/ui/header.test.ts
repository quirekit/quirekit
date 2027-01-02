import { expect, it } from "vitest";
import { whiteboardMenu } from "./header";

it("calls the phone menu More when the host keeps the file commands", () => {
  const search = { value: "board:search", label: "搜索" }, save = { value: "save", label: "保存" };
  expect(whiteboardMenu([], [search], undefined, "zh-CN", false)).toMatchObject({ label: "更多", icon: "moreHorizontal" });
  expect(whiteboardMenu([save], [search], undefined, "zh-CN", false)).toMatchObject({ label: "文件", icon: "menu" });
});
