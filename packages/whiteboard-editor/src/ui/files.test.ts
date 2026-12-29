import { describe, expect, it } from "vitest";
import { whiteboardMessages } from "../locale/resolve";
import { bindWhiteboardControls, whiteboardControls } from "./files";

describe("whiteboard file permissions", () => {
  it.each(["en-US", "zh-CN"])("keeps read-only boards exportable in both %s layouts", locale => {
    const text = whiteboardMessages(locale);
    const { toolbar, directory, viewport } = whiteboardControls(text, undefined, text.boardReadonly);
    expect(directory.filter(item => item.disabled).map(item => item.value)).toEqual(["import"]);
    expect(toolbar.filter(item => !item.disabled).map(item => item.label)).toEqual([text.exportSource, text.exportPng]);
    expect(viewport[0]).toMatchObject({ label: text.fit, disabled: false });
  });
  it("locks actions until the scene has mounted", () => {
    const text = whiteboardMessages("en-US");
    const { toolbar, directory, viewport } = whiteboardControls(text, text.notReady);
    expect([...toolbar, ...directory, ...viewport].every(item => item.disabled)).toBe(true);
  });
  it("uses the same plugin order and edit permission in the toolbar, mobile menu and footer", () => {
    const controls = whiteboardControls(whiteboardMessages("en-US"));
    const calls: string[] = [];
    const plugins = [
      { hide: ["png", "fit"], items: [{ value: "save", label: "Save" }], commands: { save: (id: string) => calls.push(id) } },
      { readOnly: true, items: [{ value: "info", label: "Info" }], commands: { info: (id: string) => calls.push(id) } }
    ];
    const locked = bindWhiteboardControls(controls, plugins, true);
    for (const entries of [locked.toolbar, locked.directory]) {
      expect(entries.map(item => item.value)).toEqual(["import", "source", "save", "info"]);
      expect(entries.find(item => item.value === "save")?.disabled).toBe(true);
    }
    expect(locked.viewport).toEqual([]);
    const fallback = (key: string) => { calls.push(key); };
    locked.execute("ignored", "save", fallback);
    locked.execute("board", "info", fallback);
    locked.execute("board", "source", fallback);
    bindWhiteboardControls(controls, plugins, false).execute("editing", "save", fallback);
    expect(calls).toEqual(["board", "source", "editing"]);
  });
});
