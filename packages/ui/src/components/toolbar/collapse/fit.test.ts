import { describe, expect, it } from "vitest";
import type { QuireKitToolbarEntry } from "../types";
import { fitToolbarSlots, measureToolbarSlots } from "./fit";
import { pinnedToolbarSlots } from "./order";
import type { ToolbarCollapseSlot, ToolbarSlotSize } from "./types";
import { listToolbarCollapseSlots, splitToolbarCollapseSlots } from "./units";

/** @param value - Group. @param children - Its controls; a trailing `-` marks one that leaves first, `!` one that never leaves. @returns A group. */
function group(value: string, ...children: readonly string[]): QuireKitToolbarEntry {
  return { value, label: "", kind: "group", children: children.map(name => ({ value: name.replace(/[-!]$/u, ""), label: name,
    ...(name.endsWith("-") ? { collapse: "first" as const } : name.endsWith("!") ? { collapse: "never" as const } : {}) })) };
}

const line = { value: "line", label: "", kind: "separator" } as const;
const slots = listToolbarCollapseSlots([
  group("history", "undo!", "redo!", "paint"), line, group("text", "bold", "sup-", "sub-", "ink"), line,
  group("lists", "bullet", "indent"), line, group("tasks", "search-", "format-")
]);

/** @param entries - Row or menu. @returns Its layout in one line. */
function outline(entries: readonly QuireKitToolbarEntry[]): string {
  return entries.map(entry => entry.kind === "separator" ? "|" : entry.children!.map(child => child.value).join(" ")).join(" ");
}

/** @param shown - Controls in the row. @returns Edges with 4px inside a group and 8px between top-level entries. */
function boxes(shown: readonly ToolbarCollapseSlot[]) {
  let end = 100;
  return shown.map((slot, index) => {
    const start = end + (index === 0 ? 0 : slot.group && slot.group === shown[index - 1]!.group ? 4 : 8);
    end = start + (slot.entry.kind === "separator" ? 1 : 28);
    return { start, end };
  });
}

describe("priority collapse", () => {
  it("lets the marked controls leave from the end of the row, then the others", () => {
    const steps = Array.from({ length: slots.length }, (_, index) => outline(splitToolbarCollapseSlots(slots, slots.length - index).visible));
    expect([...new Set(steps)]).toEqual([
      "undo redo paint | bold sup sub ink | bullet indent | search format",
      "undo redo paint | bold sup sub ink | bullet indent | search",
      "undo redo paint | bold sup sub ink | bullet indent",
      "undo redo paint | bold sup ink | bullet indent",
      "undo redo paint | bold ink | bullet indent",
      "undo redo paint | bold ink | bullet",
      "undo redo paint | bold ink",
      "undo redo paint | bold",
      "undo redo paint",
      "undo redo",
      "undo"
    ]);
  });

  it("keeps what left the row in display order, divided as it was", () => {
    expect(outline(splitToolbarCollapseSlots(slots, slots.length - 6).collapsed)).toBe("sup sub | indent | search format");
  });

  it("holds the pinned controls however narrow the row gets", () => {
    expect(pinnedToolbarSlots(slots)).toBe(2);
    expect(pinnedToolbarSlots(slots.slice(3))).toBe(0);
  });

  it("returns to the same fit after measuring a row with controls missing from its middle", () => {
    const sizes = new Map<string, ToolbarSlotSize>();
    measureToolbarSlots(sizes, slots, slots, boxes(slots));
    const full = [...sizes];
    for (let available = 60; available < 420; available += 7) {
      const count = fitToolbarSlots(sizes, slots, { available, more: 36, resident: true })!;
      const { shown } = splitToolbarCollapseSlots(slots, count);
      const row = boxes(shown);
      if (count > 2) expect(row.at(-1)!.end - row[0]!.start).toBeLessThanOrEqual(available - 36 + 0.5);
      measureToolbarSlots(sizes, slots, shown, row);
      expect(fitToolbarSlots(sizes, slots, { available, more: 36, resident: true })).toBe(count);
    }
    expect([...sizes]).toEqual(full);
  });

  it("waits for a control that was never measured", () => {
    expect(fitToolbarSlots(new Map(), slots, { available: 400, more: 36, resident: false })).toBeUndefined();
  });
});
