import { expect, it } from "vitest";
import { editorUnderlineGallery, editorUnderlineSample, indexListPresets, projectListPreview, projectLinkFields, projectLinkTargets } from "./index";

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

it("projects native underline samples and a product-defined subset without changing their order", () => {
  expect(editorUnderlineGallery("zh-CN").items).toHaveLength(18);
  const gallery = editorUnderlineGallery("en", ["none", "wavyDouble", "words", "dottedHeavy"]);
  expect(gallery.items.map(item => item.label)).toEqual(["None", "Double wave", "Words", "Thick dotted"]);
  expect(editorUnderlineSample("none").lines).toEqual([]);
  expect(editorUnderlineSample("wavyDouble").lines).toHaveLength(2);
  expect(editorUnderlineSample("words").path).toContain("M40");
  expect(editorUnderlineSample("dottedHeavy")).toMatchObject({ width: 2, dash: "1 2" });
});

it("aligns thumbnail strokes after the longest compound list marker", () => {
  expect(projectListPreview([{depth:0,marker:"1."},{depth:2,marker:"2.1.3."}])).toEqual([
    { marker:"1.", transform:"translate(12, 22)", path:"M 48 0 H 92" },
    { marker:"2.1.3.", transform:"translate(28, 44)", path:"M 48 0 H 76" }
  ]);
});

it("shares link captions and aliases while retaining the exact bookmark identity", () => {
  expect(projectLinkFields("en", []).bookmarkHint).toBe("This document has no available bookmarks");
  const result = projectLinkFields("zh-CN", ["_Ref1", "正文"], { _Ref1: "引言" });
  expect(result.options).toEqual([{ value: "_Ref1", label: "引言" }, { value: "正文", label: "正文" }]);
  expect(result.bookmarkHint).toBe(result.bookmark);
});
