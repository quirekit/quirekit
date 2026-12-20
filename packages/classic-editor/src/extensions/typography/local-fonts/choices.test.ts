import { expect, it } from "vitest";
import { collectLocalFamilies } from "./families";
import { groupFontChoices } from "./choices";

it("keeps the current spelling and searches localized, full and PostScript names without duplicate styles", () => {
  const catalog = collectLocalFamilies([
    { family: "SimHei" }, { family: "Arial" }, { family: "Arial", fullName: "Arial Italic" },
    { family: "PingFang SC", fullName: "苹方-简 常规体" },
    { family: "pingfang sc", postscriptName: "PingFangSC-Bold" },
    { family: "Wingdings" }, { family: ".Hidden" }, { family: " " }, { family: "Menlo" }
  ]);
  const base = ["黑体", "Arial"].map((family, index) => ({
    family, label: family, value: "logical:" + family, current: index === 0, disabled: false,
    availabilityMessage: "替代"
  }));
  const options = groupFontChoices(base, catalog, ["Menlo", "Missing"], "zh-CN", name => "logical:" + name);
  expect(options.map(row => row.value)).toEqual([
    "logical:黑体", "logical:Menlo", "logical:Arial", "logical:PingFang SC", "logical:Wingdings"
  ]);
  expect(options[0]).toMatchObject({ current: true, label: "黑体", availabilityMessage: "" });
  expect(options[0]?.keywords).toContain("SimHei");
  expect(options[1]?.group).toBe("最近使用");
  expect(options[2]?.group).toBe("常用字体");
  expect(options[2]?.keywords).toContain("Arial Italic");
  expect(options[3]).toMatchObject({ group: "本机字体", label: "苹方-简" });
  expect(options[3]?.keywords).toEqual(expect.arrayContaining(["PingFang SC", "PingFangSC-Bold", "苹方-简 常规体"]));
  expect(options[4]?.family).toBe("");
});

it("offers each local family once across large menus and keeps the browser family as the value", () => {
  const faces = Array.from({ length: 1000 }, (_, i) => ({ family: "Font " + i }));
  const catalog = collectLocalFamilies([...faces, ...faces]);
  const options = groupFontChoices([], catalog, [], "en", name => name);
  expect(options).toHaveLength(1000);
  expect(options[999]).toMatchObject({ label: "Font 999", value: "Font 999", group: "Local fonts" });
});
