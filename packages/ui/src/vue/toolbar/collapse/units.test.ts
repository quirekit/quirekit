import { expect, it } from "vitest";
import type { QuireKitToolbarEntry } from "../../../components/toolbar/types";
import { listToolbarCollapseSlots, splitToolbarCollapseSlots } from "../../../components/toolbar/collapse/units";

const items: readonly QuireKitToolbarEntry[] = [
  { value: "undo", label: "撤销" },
  { value: "sep", label: "", kind: "separator" },
  { value: "format", label: "格式", kind: "group", children: [
    { value: "bold", label: "加粗" }, { value: "italic", label: "斜体" }, { value: "hidden", label: "隐藏", hidden: true }, { value: "underline", label: "下划线" }
  ] }
];

it("splits a group between the row and the panel under the same identity", () => {
  const slots = listToolbarCollapseSlots(items);
  expect(slots.map(slot => slot.key)).toEqual(["undo", "~s1", "format/bold", "format/italic", "format/underline"]);
  const split = splitToolbarCollapseSlots(slots, 3);
  expect(split.visible.map(entry => entry.value)).toEqual(["undo", "sep", "format"]);
  expect(split.visible[2]?.children?.map(child => child.value)).toEqual(["bold"]);
  expect(split.collapsed.map(entry => entry.value)).toEqual(["format"]);
  expect(split.collapsed[0]?.children?.map(child => child.value)).toEqual(["italic", "underline"]);
});

it("drops a leading separator from the panel", () => {
  const split = splitToolbarCollapseSlots(listToolbarCollapseSlots(items), 1);
  expect(split.collapsed.map(entry => entry.value)).toEqual(["format"]);
});

it("keeps separator positions, grouped paths and literal command values distinct", () => {
  const divider = { kind: "separator", value: "edit", label: "" } as const;
  const hidden = { value: "invisible", label: "", hidden: true };
  const slots = listToolbarCollapseSlots([
    hidden, divider, { value: "~s0", label: "Literal" }, { value: "edit/undo", label: "Undo all" },
    { kind: "group", value: "edit", label: "Edit", children: [
      hidden, divider, { value: "undo", label: "Undo" }, divider, { value: "~s2", label: "Literal" },
    ] },
  ]);
  expect(slots.map(slot => slot.key)).toEqual(["~s0", "~0s0", "edit~1undo", "edit/~s0", "edit/undo", "edit/~s2", "edit/~0s2"]);
  expect(slots.map(slot => slot.entry.value)).toEqual(["edit", "~s0", "edit/undo", "edit", "undo", "edit", "~s2"]);
});
