import { describe, expect, it } from "vitest";
import type { QuireKitMenuEntry } from "../../menu/types";
import type { QuireKitToolbarEntry } from "../types";
import { listToolbarCollapseSlots } from "../collapse/units";
import { pinnedToolbarSlots } from "../collapse/order";
import { partitionToolbarMore, toolbarMoreEntries } from "./partition";
import { toolbarMenuEvent, toolbarMenuRows } from "./rows";

/** @param entries - Menu level. @param label - Visible name. @returns The row with that name at any depth. */
function row(entries: readonly QuireKitMenuEntry[], label: string): QuireKitMenuEntry {
  for (const entry of entries) {
    if (entry.label === label) return entry;
    const nested = entry.children && row(entry.children, label);
    if (nested) return nested;
  }
  return undefined as unknown as QuireKitMenuEntry;
}

describe("controls as menu rows", () => {
  const items: QuireKitToolbarEntry[] = [
    { value: "text", label: "Text", kind: "group", children: [
      { value: "sup", label: "Superscript", kind: "toggle", pressed: true, icon: "superscript" },
      { value: "case", label: "Change case", kind: "menu", items: [{ value: "upper", label: "UPPER" }] },
      { value: "fill", label: "Fill", kind: "custom", contentRenderer: "palette" },
      { value: "locked", label: "Locked", disabled: true, disabledReason: "Read only" }
    ] },
    { value: "marks", label: "Marks", kind: "menu", inline: true, items: [
      { value: "mode", label: "Mode", kind: "radio-group", selectedValue: "upper", children: [{ value: "upper", label: "Always" }] }
    ] },
    { value: "page", label: "Blank page", kind: "split", items: [{ value: "wide", label: "Landscape" }] }
  ];
  const { items: rows, routes } = toolbarMenuRows(items);

  it("keeps state, reasons and headings", () => {
    expect(rows[0]).toMatchObject({ kind: "group", label: "Text" });
    expect(row(rows, "Superscript")).toMatchObject({ checked: true, icon: "superscript", closeOnSelect: true });
    expect(row(rows, "Locked")).toMatchObject({ disabled: true, reason: "Read only" });
    expect(row(rows, "Change case").kind).toBe("submenu");
    expect(row(rows, "Fill")).toMatchObject({ disclosure: true });
  });

  it("sends the event the control would have sent", () => {
    expect(toolbarMenuEvent(routes.get(row(rows, "Superscript").value)!)).toMatchObject({
      value: "sup", path: ["text", "sup"], source: "toggle", pressed: false });
    expect(toolbarMenuEvent(routes.get(row(rows, "UPPER").value)!)).toMatchObject({
      value: "upper", path: ["text", "case", "upper"], source: "menu" });
    expect(routes.get(row(rows, "Fill").value)).toMatchObject({ panel: true, path: ["text", "fill"] });
  });

  it("separates equal values of different menus and keeps the chosen option", () => {
    const mode = row(rows, "Mode");
    expect(mode.selectedValue).toBe(mode.children![0]!.value);
    expect(mode.selectedValue).not.toBe(row(rows, "UPPER").value);
    expect(rows[1]).toBe(mode);
  });

  it("keeps the action of a split beside its options", () => {
    const page = rows.at(-1)!;
    expect(page.children!.map(child => child.label)).toEqual(["Blank page", "", "Landscape"]);
    expect(toolbarMenuEvent(routes.get(page.children![0]!.value)!)).toMatchObject({ value: "page", path: ["page"], source: "action" });
  });

  it("stays open for repeated choices when asked", () => {
    const { items: open } = toolbarMenuRows(items, { keepOpen: true });
    expect(row(open, "Superscript").closeOnSelect).toBe(false);
    expect(row(open, "Always").closeOnSelect).toBe(false);
    expect(row(open, "Fill").closeOnSelect).toBe(true);
  });
});

describe("entries around the more menu", () => {
  const items: QuireKitToolbarEntry[] = [
    { value: "undo", label: "Undo", collapse: "never" }, { value: "a", label: "", kind: "separator" },
    { value: "bold", label: "Bold" }, { value: "b", label: "", kind: "separator" },
    { value: "extra", label: "Extra", kind: "group", collapse: "always", children: [{ value: "sort", label: "Sort" }] }
  ];

  it("takes resident entries and their separators out of the row", () => {
    const { row: visible, fixed } = partitionToolbarMore(items);
    expect(visible.map(item => item.value)).toEqual(["undo", "a", "bold"]);
    expect(fixed.map(item => item.value)).toEqual(["extra"]);
    expect(pinnedToolbarSlots(listToolbarCollapseSlots(visible))).toBe(1);
  });

  it("lists what the width pushed out first, without the row's group names", () => {
    const fixed = [items[4]!];
    expect(toolbarMoreEntries([], fixed)).toBe(fixed);
    const list = toolbarMoreEntries([{ value: "find", label: "Editing", kind: "group", children: [] }], fixed);
    expect(list.map(item => [item.kind, item.label])).toEqual([["group", ""], ["separator", ""], ["group", "Extra"]]);
  });
});
