import { expect, it } from "vitest";
import { closesToolbarOverflow } from "./collapse/activation";
import { resolveQuireKitToolbarVisibleUnits } from "./collapse";

const unit = (advance: number, separator = false) => ({ advance, separator });

it("keeps every unit when the row fits and reserves the more control otherwise", () => {
  const units = [unit(60), unit(9, true), unit(108), unit(9, true), unit(88)];
  expect(resolveQuireKitToolbarVisibleUnits(units, 274, 36)).toBe(5);
  // Budget 273 - 36 = 237 keeps 60 + 9 + 108 + 9, then drops the trailing separator.
  expect(resolveQuireKitToolbarVisibleUnits(units, 273, 36)).toBe(3);
});

it("never ends the visible row on a separator and may collapse everything", () => {
  const units = [unit(60), unit(9, true), unit(108)];
  expect(resolveQuireKitToolbarVisibleUnits(units, 120, 36)).toBe(1);
  expect(resolveQuireKitToolbarVisibleUnits(units, 40, 36)).toBe(0);
});

it("keeps a fitted prefix stable after measuring a translated floating toolbar", () => {
  // A translated edge may land a fraction past its starting pixel in either writing direction.
  const units = [unit(28.00001), unit(34), unit(34), unit(34)];
  expect(resolveQuireKitToolbarVisibleUnits(units, 96, 34)).toBe(2);
  expect(resolveQuireKitToolbarVisibleUnits(units, 95, 34)).toBe(1);
  expect(resolveQuireKitToolbarVisibleUnits(units, 130, 34)).toBe(4);
});

it("keeps toggles interactive unless they hand over to another panel", () => {
  const item = { label: "Bold", value: "bold", kind: "toggle" } as const;
  expect(closesToolbarOverflow({ source: "toggle", item })).toBe(false);
  expect(closesToolbarOverflow({ source: "toggle", item: { ...item, overlayProps: { closeOnSelect: false } } })).toBe(false);
  expect(closesToolbarOverflow({ source: "toggle", item: { ...item, overlayProps: { closeOnSelect: true } } })).toBe(true);
  expect(closesToolbarOverflow({ source: "action", item: { label: "Find", value: "find" } })).toBe(true);
});
