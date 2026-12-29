import { describe, expect, it } from "vitest";
import { projectClassicSurface } from "../../../../plugin/registry/profile";
import { classicSelectionMore, classicSelectionOverflow } from "./overflow";
import { classicCompactSelection, classicSelectionRows } from "./rows";

const entries = ["lower","reset","upper","settings"].map(id => ({
  id, entry:{label:id,value:id,icon:"caseSensitive"}, placement:"overflow"
}));

describe("selection menu projection", () => {
  it("groups allowed children at the first occurrence and skips missing plugins", () => {
    const items = projectClassicSurface(entries, { items:["settings","upper","absent","lower"] }, "selection-popup-item");
    const menu = classicSelectionOverflow(items, item => item.entry, item => item.id === "settings" ? undefined : "Case");
    expect(menu.map(item => item.label)).toEqual(["settings","Case"]);
    expect(menu[1]?.children?.map(item => [item.label,item.icon])).toEqual([["upper",undefined],["lower",undefined]]);
    const rows = classicSelectionRows(items, item => [item.entry], classicSelectionMore(menu,false,true), true);
    expect(rows.map(row => row.items.map(item => item.label))).toEqual([["More text actions"]]);
    const compact = classicCompactSelection([entries[0]!.entry],classicSelectionMore(menu,true,false));
    expect(compact.map(item => item.text)).toEqual(["lower","更多"]);
    expect(compact[0]?.icon).toBeUndefined();
  });

  it("distinguishes default, hidden and invalid host menus", () => {
    expect(projectClassicSurface(entries,undefined,"selection-popup-item")).toBe(entries);
    expect(projectClassicSurface(entries,false,"selection-popup-item")).toEqual([]);
    expect(projectClassicSurface(entries,{items:[]},"selection-popup-item")).toEqual([]);
    expect(() => projectClassicSurface(entries,{items:["upper","upper"]},"selection-popup-item")).toThrow(/Duplicate/);
  });
});
