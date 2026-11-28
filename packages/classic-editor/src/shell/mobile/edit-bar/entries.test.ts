import { describe, expect, it } from "vitest";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import type { ClassicEditorRibbonTabContribution } from "../../../types";
import type { ResolvedClassicEditorCommandBarGroup } from "../../contribution/command-bar";
import { classicEditBarPanelGroups, createClassicEditBarEntries, classicEditBarRows } from "./entries";

/** @param id - Group id. @param tabId - Owning task. @param mobile - Edit-bar panel. @param items - Ribbon items. @returns Resolved group. */
function group(id: string, tabId: string, mobile?: "text" | "paragraph" | "history" | false, items: ResolvedClassicEditorCommandBarGroup["items"] = [control(`${id}-item`)]): ResolvedClassicEditorCommandBarGroup {
  return { id, tabId, label: id, presentation: "inline", items, ...(mobile === undefined ? {} : { mobile }) };
}
/** @param id - Control id. @param extra - Order and placement fields. @returns Minimal ribbon control. */
function control(id: string, extra: { order?: number; mobileOrder?: number; mobile?: "text" | false } = {}): ResolvedClassicEditorCommandBarGroup["items"][number] {
  return { kind: "ribbon-control", id, groupId: "", label: id, behavior: { kind: "command", command: id }, ...extra } as unknown as ResolvedClassicEditorCommandBarGroup["items"][number];
}
/** @param id - Task id. @returns Ordinary ribbon task. */
function tab(id: string): ClassicEditorRibbonTabContribution {
  return { kind: "ribbon-tab", id, label: id };
}
/** @param count - Icon actions. @param prefix - Value prefix. @returns Icon controls of one unit each. */
function icons(count: number, prefix: string): QuireKitToolbarEntry[] {
  return Array.from({ length: count }, (_, index) => ({ value: `${prefix}${index}`, label: `${prefix}${index}`, icon: "bold" }));
}

const groups = [group("format", "home", "text"), group("lists", "home", "paragraph"), group("history", "home"),
  group("content", "insert"), group("setup", "page")];

describe("Classic edit-bar projection", () => {
  it("routes declared groups to Text and Paragraph and every other group to its task", () => {
    expect(classicEditBarPanelGroups("text", groups).map(item => item.id)).toEqual(["format"]);
    expect(classicEditBarPanelGroups("paragraph", groups).map(item => item.id)).toEqual(["lists"]);
    expect(classicEditBarPanelGroups("insert", groups).map(item => item.id)).toEqual(["content"]);
    expect(classicEditBarPanelGroups("tab:home", groups).map(item => item.id)).toEqual(["history"]);
    expect(classicEditBarPanelGroups("outline", groups)).toEqual([]);
  });

  it("lets an item override its group's placement and orders groups and items for the edit bar", () => {
    const tools = group("history", "home", "history", [control("undo", { order: 1 }), control("painter", { order: 3, mobile: "text" }), control("redo", { order: 2 })]);
    const insert = group("content", "insert", undefined, [control("bookmark", { order: 5 }), control("image", { order: 20, mobileOrder: 1 })]);
    const page = group("page", "insert", undefined, [control("break", { order: 1 })]);
    expect(classicEditBarPanelGroups("history", [tools]).map(item => item.items.map(entry => entry.id))).toEqual([["undo", "redo"]]);
    expect(classicEditBarPanelGroups("text", [tools]).map(item => item.items.map(entry => entry.id))).toEqual([["painter"]]);
    const ordered = classicEditBarPanelGroups("insert", [page, { ...insert, mobileOrder: 0 }]);
    expect(ordered.map(item => [item.id, item.items.map(entry => entry.id)])).toEqual([["content", ["image", "bookmark"]], ["page", ["break"]]]);
  });

  it("leaves desktop-only groups and controls out of every panel", () => {
    const lists = group("lists", "home", "paragraph", [control("indent"), control("settings", { mobile: false })]);
    const review = group("review", "insert", false);
    expect(classicEditBarPanelGroups("paragraph", [lists]).map(item => item.items.map(entry => entry.id))).toEqual([["indent"]]);
    expect(classicEditBarPanelGroups("insert", [review])).toEqual([]);
  });

  it("gives every group its own row in order and skips separators", () => {
    const format: QuireKitToolbarEntry = { value: "group:format", label: "Format", kind: "group", children: [
      { value: "family", label: "Font", kind: "menu", text: "Calibri", items: [] }, ...icons(7, "a")] };
    const rows = classicEditBarRows([format, { value: "separator:x", label: "", kind: "separator" },
      { value: "hidden", label: "Hidden", icon: "bold", hidden: true }, { value: "menu:graphics", label: "Graphics", kind: "menu", items: [] }]);
    expect(rows.map(row => [row.value, row.items.map(item => item.value)])).toEqual([
      ["group:format", ["group:format"]], ["menu:graphics", ["menu:graphics"]]
    ]);
    expect(rows[0]?.items[0]).toBe(format);
  });

  it("projects only the open panel and lists the remaining tasks behind More", () => {
    const projected: string[] = [];
    const entries = createClassicEditBarEntries({
      tabs: [tab("home"), tab("insert"), tab("page")], groups, active: "text", outline: true,
      project: input => { projected.push(...input.map(item => item.id)); return [{ value: "action", label: "Action", icon: "bold" }]; },
      tabLabel: item => item.id,
      labels: { text: "Text", paragraph: "Paragraph", insert: "Insert", outline: "Outline" }
    });
    expect(projected).toEqual(["format"]);
    expect(entries.map(entry => [entry.value, entry.placement ?? "bar", entry.panel?.length ?? null])).toEqual([
      ["text", "bar", 1], ["paragraph", "bar", 0], ["insert", "bar", 0], ["outline", "bar", null],
      ["tab:home", "more", 0], ["tab:page", "more", 0]
    ]);
  });
});
