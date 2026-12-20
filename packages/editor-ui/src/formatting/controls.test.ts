import { expect, it } from "vitest";
import { indexListPresets, projectLinkTargets } from "./index";

it("preserves list order, nesting and product preset identities across scopes", () => {
  const items = ["multi", "single", "multi"].map((scope, index) => ({
    scope, value: String(index), label: scope, lines: [{ depth: index, marker: "1." }]
  }));
  const { groups, presets } = indexListPresets(items);
  expect(groups.get("multi")).toEqual([items[0], items[2]]);
  expect(presets.get("2")?.lines).toEqual([{ marker: "1.", depth: 2 }]);
});

it("distinguishes omitted document navigation from an empty heading catalog", () => {
  expect(projectLinkTargets("en").modes.map(mode => mode.value)).toEqual(["external", "bookmark"]);
  expect(projectLinkTargets("en", []).documents).toEqual([{ value: "top", label: "Document top" }]);
  const heading = { label: "1. A", value: "0" };
  const targets = projectLinkTargets("zh-CN", [heading], true);
  expect(targets.documents).toEqual([{ value: "top", label: "文档顶端" }, heading]);
  expect(targets.modes.every(mode => mode.disabled)).toBe(true);
});
