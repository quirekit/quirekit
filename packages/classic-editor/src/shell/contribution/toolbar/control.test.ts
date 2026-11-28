import { expect, it } from "vitest";
import { projectClassicToolbarControl } from "./control";

it("marks desktop-only controls so mobile toolbars leave them out", () => {
  const base = { kind: "ribbon-control" as const, groupId: "format", label: { en: "Settings", "zh-CN": "格式设置" }, behavior: { execute: () => true } };
  expect(projectClassicToolbarControl({ ...base, id: "settings", mobile: false }, undefined, "zh-CN").mobile).toBe(false);
  expect(projectClassicToolbarControl({ ...base, id: "bold" }, undefined, "zh-CN")).not.toHaveProperty("mobile");
});
