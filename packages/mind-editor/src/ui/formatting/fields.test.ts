import { expect, it } from "vitest";
import { mindEditorTranslator } from "../../locale/resolve";
import { mindStyleColorFields, mindStyleHint } from "./fields";
import { mindMarkerChoices, mindMarkerHint, mindMarkerValues } from "./markers";

it.each(["zh-CN", "en"])("keeps mixed, transparent, inherited and explicit colors distinct (%s)", locale => {
  const t = mindEditorTranslator(locale);
  const values = mindStyleColorFields({ fill: "transparent", color: null, lineColor: "#4c4c4c" }, t);
  expect(values.map(field => field.caption)).toEqual([t("mixed"), t("transparent"), t("themeDefault"), "#4c4c4c"]);
  expect(values.map(field => field.resetActive)).toEqual([false, false, true, false]);
  expect(values.every(field => /^#[0-9a-f]{6}$/iu.test(field.color))).toBe(true);
  expect(mindStyleHint({ selectedCount: 2, readOnly: true }, t)).toContain(t("readOnly"));
});

it("keeps unmodified fields out of a marker change and clears only that group", () => {
  const t = mindEditorTranslator("en");
  const values = mindMarkerValues({ note: "keep this", marker: "priority-1", flag: "flag-red" });
  expect(values).toEqual({ marker: "priority-1", flag: "flag-red" });
  const groups = mindMarkerChoices({ ...values, marker: null }, t);
  expect(groups.find(item => item.field === "flag")?.value).toEqual(["flag-red"]);
  expect(groups.find(item => item.group.field === "marker")?.value).toEqual([]);
  expect(mindMarkerHint(0, t)).toBe(t("selectTopics"));
  expect(mindMarkerHint(3, t)).toBe(t("batchMarkers", { count: 3 }));
});
