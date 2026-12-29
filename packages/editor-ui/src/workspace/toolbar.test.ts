import { describe, expect, it } from "vitest";
import { bindEditorToolbar, composeEditorToolbar } from "./toolbar";

const original = [
  { value: "group", label: "", kind: "group" as const, children: [{ value: "save", label: "Save" }] },
  { value: "divider", label: "", kind: "separator" as const },
  { value: "print", label: "Print" }
];

describe("editor toolbar contributions", () => {
  it("replaces a nested action, hides empty groups, and preserves the input", () => {
    const command = { value: "save", label: "Save as…" };
    const next = composeEditorToolbar(original, [{ items: [command, { value: "extra", label: "Export" }] }], "home");
    expect(next[0]?.children).toEqual([command]);
    expect(next.at(-1)?.value).toBe("extra");
    expect(composeEditorToolbar(original, [{ hide: ["save"] }], "home")).toEqual([original[2]]);
    expect(original[0]?.children?.[0]?.label).toBe("Save");
  });
  it("guards nested plugins at render and dispatch and permits explicit read-only actions", () => {
    const session: string[] = [];
    const plugins = [
      { commands: { save: (engine: string[]) => engine.push("write") } },
      { tab: "page", readOnly: true, commands: { print: (engine: string[]) => engine.push("print") } }
    ];
    const locked = bindEditorToolbar(original, plugins, "page", true);
    const fallback = (key: string) => session.push("product:" + key);
    expect(locked.items[0]?.children?.[0]?.disabled).toBe(true);
    locked.execute(session, "save", fallback);
    locked.execute(session, "print", fallback);
    const home = bindEditorToolbar(original, plugins, "home", false);
    home.execute(session, "print", fallback);
    home.execute(session, "save", fallback);
    expect(session).toEqual(["print", "product:print", "write"]);
  });
  it("retains the base reference for other tabs and gives later declarations precedence", () => {
    const plugins = [{ tab: "page", items: [{ value: "print", label: "One" }] },
      { tab: "page", items: [{ value: "print", label: "Two" }] }];
    expect(composeEditorToolbar(original, plugins, "home")).toBe(original);
    expect(composeEditorToolbar(original, plugins, "page").map(item => item.label)).toEqual(["", "", "Two"]);
  });
});
