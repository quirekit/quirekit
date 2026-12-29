import type { QuireKitMenuEntry } from "@quirekit/ui";
import { toolbarMenuRows } from "@quirekit/ui/shared";
import { expect, it } from "vitest";
import { classicFontTargetControl, createClassicFontTargetMenu } from "./targets";

it("keeps one width and swaps the icon for a short script name", () => {
  const controls = (["all", "eastAsia", "latin", "complexScript"] as const).map(target => classicFontTargetControl(target, "zh-CN"));
  expect(new Set(controls.map(control => control.span)).size).toBe(1);
  expect(controls.map(control => ["icon" in control ? control.icon : undefined, "text" in control ? control.text : undefined])).toEqual([
    ["fontScript", undefined], [undefined, "中文"], [undefined, "西文"], [undefined, "复杂"]
  ]);
});

it("names the scope in full for the tooltip, the screen reader and the More menu", () => {
  const chinese = classicFontTargetControl("complexScript", "zh-CN");
  expect([chinese.label, chinese.tooltip]).toEqual(["字体应用到：复杂文字", "字体应用到：复杂文字"]);
  expect(classicFontTargetControl("eastAsia", "en").label).toBe("Apply font to: Chinese");
  expect(toolbarMenuRows([chinese]).items[0]!.label).toBe("字体应用到：复杂文字");
});

it("closes the toolbar menu after a scope is chosen, but not the phone panel that goes on to the fonts", () => {
  const closes = (items: readonly QuireKitMenuEntry[]) => items.flatMap(item => item.children ?? []).map(choice => choice.closeOnSelect);
  expect(closes(classicFontTargetControl("all", "zh-CN").items)).toEqual([true, true, true, true]);
  expect(closes(createClassicFontTargetMenu("all", "zh-CN"))).toEqual([undefined, undefined, undefined, undefined]);
});
