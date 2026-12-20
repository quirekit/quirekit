import { expect, it } from "vitest";
import { projectQuireKitMenu } from "./projection";
import type { QuireKitMenuEntry } from "./types";

it("removes empty contributions and orphan dividers while preserving surviving IDs, order and object identity", () => {
  const paste: QuireKitMenuEntry = { value: "paste", label: "Paste", shortcut: ["⌘", "V"] };
  const cut = { value: "cut", label: "Cut" };
  const divider: QuireKitMenuEntry = { value: "rule", kind: "separator", label: "" };
  const empty: QuireKitMenuEntry = { value: "tools", label: "Tools", kind: "group", children: [
    { value: "export", kind: "submenu", label: "Export", children: [divider] }
  ] };
  const source = [divider, cut, divider, empty, divider, paste, divider];
  const visible = projectQuireKitMenu(source);
  expect(visible).toEqual([cut, divider, paste]);
  expect(visible[2]).toBe(paste);
  expect(source).toHaveLength(7);
  expect(projectQuireKitMenu(visible)).toBe(visible);
});

it("propagates group restrictions to nested controls and leaves mixed restrictions inspectable", () => {
  const copy = { value: "copy", label: "Copy" };
  const group: QuireKitMenuEntry = {
    value: "formats", kind: "radio-group", label: "Formats", children: [copy], disabled: true, reason: "Read only"
  };
  const parent: QuireKitMenuEntry = { value: "target", label: "Target", kind: "submenu", children: [group] };
  const [item] = projectQuireKitMenu([parent]);
  expect(item).toMatchObject({ disabled: true, reason: "Read only" });
  expect(item?.children?.[0]?.children?.[0]).toMatchObject({ disabled: true, reason: "Read only" });
  expect(copy).not.toHaveProperty("disabled");
  const other = { value: "paste", label: "Paste", disabled: true, reason: "Empty" };
  expect(projectQuireKitMenu([{ ...parent, children: [group, other] }])[0]?.disabled).toBeFalsy();
  expect(projectQuireKitMenu([{ ...parent, children: [copy] }])[0]?.disabled).toBeFalsy();
});
