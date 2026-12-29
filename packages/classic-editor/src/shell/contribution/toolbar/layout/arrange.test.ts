import type { QuireKitToolbarEntry } from "@quirekit/ui/shared";
import { describe, expect, it } from "vitest";
import type { ClassicRibbonLayout } from "../../../../types/contributions/ribbon-layout";
import { arrangeClassicRibbon } from "./arrange";
import { classicRibbonControls } from "./controls";

const label = (text: string) => ({ "zh-CN": text, en: text });
const layout: ClassicRibbonLayout = {
  row: [
    { id: "history", label: label("History"), items: ["undo"] },
    { id: "main", label: label("Main"), items: ["font", { menu: "breaks", label: label("Breaks"), icon: "file", sections: [
      { id: "plain", items: ["page", { submenu: "blank" }] },
      { id: "sections", label: label("Sections"), items: [{ rows: "section", of: ["next"] }, { submenu: "section", of: "start" }] }
    ] }] }
  ],
  more: [{ id: "extra", label: label("Extra"), items: [{ control: "target", label: label("Apply to") }, { control: "shade", icon: null }, "absent"] }],
  pinned: ["undo"],
  collapseFirst: ["font"],
  omit: ["legacy"],
  fileMenu: ["properties"]
};

/** @returns Contributed groups of one tab. */
function contributed(): readonly QuireKitToolbarEntry[] {
  return [
    { value: "group:a", kind: "group", label: "A", children: [
      { value: "host:undo", label: "Undo" }, { value: "font", label: "Font", kind: "custom" }, { value: "shade", label: "Shade", icon: "fillColor" },
      { value: "target", label: "All scripts", kind: "menu", items: [] }
    ] },
    { value: "separator:b", kind: "separator", label: "" },
    { value: "group:b", kind: "group", label: "B", disabled: true, children: [
      { value: "page", label: "Page break" }, { value: "blank", label: "Blank", kind: "split", contentRenderer: "x", items: [{ value: "portrait", label: "Portrait" }] },
      { value: "section", label: "Section", kind: "menu", items: [
        { value: "insert", kind: "group", label: "Insert", children: [{ value: "next", label: "Next" }, { value: "added", label: "Added" }] },
        { value: "start", kind: "radio-group", label: "Starts on", selectedValue: "start:next", children: [{ value: "start:next", label: "Next" }] }
      ] },
      { value: "legacy", label: "Legacy" }, { value: "properties", label: "Properties" }
    ] },
    { value: "plugin", label: "Plugin" }, { value: "quiet", label: "Quiet", collapse: "always" }
  ];
}

/** @param fileMenu - Host chrome. @returns Arranged entries. */
function arrange(fileMenu = true) {
  return arrangeClassicRibbon(contributed(), layout, { locale: "en", fileMenu, identify: value => value.replace("host:", "") });
}

/** @param entries - Toolbar level. @returns Identities, with children nested. */
function outline(entries: readonly QuireKitToolbarEntry[]): unknown[] {
  return entries.filter(entry => entry.kind !== "separator").map(entry => entry.children ? [entry.value, outline(entry.children)] : entry.value);
}

describe("ribbon layout", () => {
  it("places every control once and keeps unknown ones before more", () => {
    expect(outline(arrange())).toEqual([
      ["group:history", ["host:undo"]],
      ["group:main", ["font", ["breaks", [["plain", ["page", "blank"]], ["sections", ["section:next", "section:start"]]]]]],
      ["group:plugins", ["section", "plugin"]],
      ["extra", ["target", "shade"]],
      "quiet"
    ]);
  });

  it("offers a merged menu's leftover rows and never repeats a placed one", () => {
    const left = arrange().find(entry => entry.value === "group:plugins")!.children!.find(entry => entry.value === "section")!;
    expect(left.items!.map(row => row.value)).toEqual(["added"]);
  });

  it("marks what stays in the row and what always sits in more", () => {
    const entries = arrange();
    expect(entries.find(entry => entry.value === "group:history")!.children![0]!.collapse).toBe("never");
    expect(entries.find(entry => entry.value === "extra")!.collapse).toBe("always");
  });

  it("marks what leaves a narrowing row first, with the controls no layout names among them", () => {
    const [font, breaks] = arrange().find(entry => entry.value === "group:main")!.children!;
    expect([font!.collapse, breaks!.collapse]).toEqual(["first", undefined]);
    expect(arrange().find(entry => entry.value === "group:plugins")!.children!.map(entry => entry.collapse)).toEqual(["first", "first"]);
  });

  it("rewords and strips icons only where asked", () => {
    const [target, shade] = arrange().find(entry => entry.value === "extra")!.children!;
    expect(target!.text).toBe("Apply to");
    expect(shade).not.toHaveProperty("icon");
  });

  it("keeps an unavailable group unavailable after its controls move", () => {
    const breaks = arrange().find(entry => entry.value === "group:main")!.children!.at(-1)!;
    expect(breaks.children![0]!.children!.every(entry => entry.disabled)).toBe(true);
  });

  it("leaves file commands in the row of an editor without a file menu", () => {
    expect(JSON.stringify(outline(arrange(false)))).toContain("properties");
    expect(JSON.stringify(outline(arrange()))).not.toContain("properties");
  });

  it("names the controls a compound menu must hand over", () => {
    expect([...classicRibbonControls(layout)]).toEqual(["legacy", "undo", "font", "page", "blank", "section", "target", "shade", "absent"]);
  });
});
