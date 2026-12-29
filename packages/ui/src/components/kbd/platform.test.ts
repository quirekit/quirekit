import { afterEach, describe, expect, it, vi } from "vitest";
import { chordText, formatQuireKitShortcut, keyLabel } from "./labels";

afterEach(() => { vi.unstubAllGlobals(); });

describe("platform shortcut text", () => {
  it("joins symbols on Apple platforms", () => {
    vi.stubGlobal("navigator", { platform: "MacIntel" });
    expect(chordText(["Mod", "Shift", "S"])).toBe("⌘⇧S");
    expect(chordText(["Ctrl/⌘+Shift+V"])).toBe("⌘⇧V");
    expect(chordText(["⇧", "⌘", "S"])).toBe("⌘⇧S");
    expect(chordText(["Alt", "Shift", "↑"])).toBe("⌥⇧↑");
    expect(chordText(["⇧"])).toBe("⇧");
    expect(chordText(["Ctrl+空格"])).toBe("⌃空格");
    expect(formatQuireKitShortcut("撤销 · Ctrl/⌘ Z")).toBe("撤销 · ⌘Z");
    expect(formatQuireKitShortcut("Ctrl / ⌘ + Enter 发送")).toBe("⌘Enter 发送");
    expect(formatQuireKitShortcut("Ctrl/⌘ C / X / V 剪贴板")).toBe("⌘C / X / V 剪贴板");
  });
  it("joins words with a plus elsewhere", () => {
    vi.stubGlobal("navigator", { platform: "Win32" });
    expect(chordText(["Mod", "Shift", "S"])).toBe("Ctrl+Shift+S");
    expect(chordText(["⇧", "F3"])).toBe("Shift+F3");
    expect(keyLabel(["Ctrl/⌘", "S"])).toBe("Ctrl + S");
    expect(formatQuireKitShortcut("Ctrl/⌘ Shift G")).toBe("Ctrl+Shift+G");
    expect(formatQuireKitShortcut("请按 Ctrl/⌘+Shift+V 只粘贴文本")).toBe("请按 Ctrl+Shift+V 只粘贴文本");
    expect(formatQuireKitShortcut("Ctrl/⌘")).toBe("Ctrl");
    expect(formatQuireKitShortcut("Delete")).toBe("Delete");
  });
});
