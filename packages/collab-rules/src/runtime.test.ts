import type {} from "@quirekit/collab-contract";
import { Authority, createApplicability, declaredRootStrategy, diffDocuments } from "@quirekit/collab-linear";
import { createEditor, Extension } from "@quirekit/core";
import { Plugin, PluginKey } from "@quirekit/pm";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { createCollabRuntime } from "./runtime";

const Rules = Extension.create({
  name: "testRules",
  addProseMirrorPlugins() {
    return [
      new Plugin({ key: new PluginKey("testClientGuard"), filterTransaction: () => true }),
      new Plugin({ key: new PluginKey("testUndeclared"), appendTransaction: () => null })
    ];
  },
  addCollabRules() {
    return [
      { kind: "version", version: "3" },
      { kind: "diagnostics", reasons: ["shout"], collect: (doc) => doc.textContent.includes("!") ? ["shout:bang"] : [] },
      { kind: "server-plugin", key: "testClientGuard", role: "client" },
      { kind: "keyed", attribute: "testRegistry", paths: { items: "id" } },
      { kind: "root", attribute: "testSettings", strategy: "checked" }
    ];
  }
});

describe("Collaboration runtime", () => {
  it("refuses a feature declaring one attribute with two strategies", () => {
    const Twice = Extension.create({ name: "twice", addCollabRules: () => [
      { kind: "keyed", attribute: "testRegistry", paths: { items: "id" } },
      { kind: "root", attribute: "testRegistry", strategy: "checked" }
    ] });
    const editor = createEditor({ extensions: [StarterKit, Twice] });
    expect(() => createCollabRuntime(editor)).toThrow(/declared both merge and checked/u);
  });

  it("assembles declared rules, versions and server plugins", () => {
    const editor = createEditor({ extensions: [StarterKit, Rules], content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }] } });
    const runtime = createCollabRuntime(editor);
    expect(runtime.compat).toMatchObject({ protocol: 1, plugins: { editor: "3", testRules: "3" } });
    // The platform declares the document fonts; nothing else is left undeclared.
    expect(runtime.undeclaredRoots).toEqual([]);
    expect(declaredRootStrategy(editor.schema, "fontTheme")).toBe("merge");
    expect(declaredRootStrategy(editor.schema, "testRegistry")).toBe("merge");
    expect(declaredRootStrategy(editor.schema, "testSettings")).toBe("checked");
    expect(runtime.reasons).toEqual(["duplicate", "shout"]);
    expect(createApplicability(editor.schema).rootKeyed?.get("testRegistry")).toEqual(new Map([["items", "id"]]));
    const keys = (runtime.authority.plugins ?? []).map((plugin) => (plugin as unknown as { key: string }).key);
    expect(keys.some((key) => key.startsWith("testClientGuard$"))).toBe(false);
    expect(runtime.undeclaredPlugins.some((key) => key.startsWith("testUndeclared$"))).toBe(true);
    const schema = editor.schema, before = editor.state.doc;
    const authority = new Authority(schema, before, runtime.authority);
    const bang = schema.nodeFromJSON({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "a!" }] }] });
    expect(authority.submit({ client: "c", version: 0, changes: [{ seq: 0, delta: diffDocuments(schema, before, bang) }] }).rejected?.reason).toBe("shout:bang");
  });
});
