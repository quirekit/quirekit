import { afterEach, describe, expect, it, vi } from "vitest";
import { formatQuireKitShortcut } from "./platform";

afterEach(() => { vi.unstubAllGlobals(); });

describe("platform shortcut text", () => {
  it("shows the command key on Apple platforms", () => {
    vi.stubGlobal("navigator", { platform: "MacIntel" });
    expect(formatQuireKitShortcut("撤销 · Ctrl/⌘ Z")).toBe("撤销 · ⌘ Z");
  });
  it("shows Ctrl elsewhere and leaves other text untouched", () => {
    vi.stubGlobal("navigator", { platform: "Win32" });
    expect(formatQuireKitShortcut("Ctrl/⌘ Shift G")).toBe("Ctrl Shift G");
    expect(formatQuireKitShortcut("Delete")).toBe("Delete");
  });
});
