import { describe, expect, it } from "vitest";
import { createTheme } from "@quirekit/ui/shared";
import { classicAppearance, classicSwitch } from "./switches";

describe("Classic product preferences", () => {
  it("uses one labelled radio group per setting in both languages", () => {
    const backend = classicSwitch("backend", "canvas", "zh-CN");
    expect(backend.title).toBe("渲染方式：Canvas");
    expect(backend.items).toEqual([{kind:"radio-group",value:"backend",selectedValue:"canvas",label:"渲染方式",
      children:[{value:"canvas",label:"Canvas"},{value:"svg",label:"SVG"}]}]);
    expect(classicSwitch("locale", "en", "en").title).toBe("Interface language: English");
    expect(classicSwitch("theme", "system", "zh-CN")).toMatchObject({icon:"sunMoon", title:"外观：跟随系统"});
  });
  it("preserves host typography and dimensions when following the OS", () => {
    const base = createTheme({scheme:"light"});
    expect(classicAppearance(base, "system", false)).toBe(base);
    const dark = classicAppearance(base, "system", true);
    expect(dark.scheme).toBe("dark");
    expect(dark.color).not.toBe(base.color);
    expect(classicAppearance(dark, "dark", false)).toBe(dark);
  });
});
