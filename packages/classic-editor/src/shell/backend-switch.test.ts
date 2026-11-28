import { describe, expect, it, vi } from "vitest";
import { createClassicEditorBackendSwitch } from "./backend-switch";
import type { ClassicEditorShellModel } from "./types";

describe("Classic backend switch", () => {
  it("shows the placeholder, switches the latest instance two frames later, then hides it", () => {
    const frames: Array<() => void> = [];
    const first = { isDestroyed: false, update: vi.fn() };
    const latest = { isDestroyed: false, update: vi.fn() };
    const model = { context: { instance: first } } as unknown as ClassicEditorShellModel;
    const switchBackend = createClassicEditorBackendSwitch(model, callback => frames.push(callback));
    model.context = { instance: latest } as unknown as ClassicEditorShellModel["context"];

    switchBackend("svg");
    expect(model.documentLoading).toBe(true);
    switchBackend("canvas");
    frames.shift()!();
    expect(latest.update).not.toHaveBeenCalled();
    frames.shift()!();
    expect(latest.update.mock.calls).toEqual([[{ view: { backend: "svg" } }]]);
    expect(first.update).not.toHaveBeenCalled();
    expect(model.documentLoading).toBe(false);
    expect(frames).toHaveLength(0);
  });

  it("hides the placeholder when the instance was destroyed or the switch throws", () => {
    const frames: Array<() => void> = [];
    const instance = { isDestroyed: false, update: vi.fn(() => { throw new Error("remount failed"); }) };
    const model = { context: { instance } } as unknown as ClassicEditorShellModel;
    createClassicEditorBackendSwitch(model, callback => frames.push(callback))("svg");
    frames.shift()!();
    expect(() => frames.shift()!()).toThrow("remount failed");
    expect(model.documentLoading).toBe(false);
  });
});
