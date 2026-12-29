import { describe, expect, it } from "vitest";
import { readDataView } from "../index";
import { createDataView } from "./create";

describe("new data view", () => {
  it("names its starter fields, options and views in the interface language", () => {
    const english = createDataView("english", "en-US");
    expect(english.source.kind === "inline" && english.source.dataset.fields.map(field => field.name)).toEqual(["Name", "Status"]);
    expect(english.views.map(view => view.name)).toEqual(["Table", "Board"]);
    expect(readDataView(english)).toEqual(english);

    const chinese = createDataView("chinese", "zh-CN");
    expect(chinese.views.map(view => view.name)).toEqual(["表格", "看板"]);
    expect(createDataView("default").views.map(view => view.name)).toEqual(["表格", "看板"]);
  });
});
