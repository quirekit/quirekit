// @vitest-environment node
import { createEditor, Extension, type QuireAnyExtension } from "@quirekit/core";
import { describe, expect, it } from "vitest";
import type { ClassicEditorPlugin, ClassicEditorPreset, ClassicEditorPresetContext } from "../types";
import { resolveClassicEditorExtensions } from "./extensions";

const presetExtension = Extension.create({ name: "presetFixture" });
const tableExtension = Extension.create({ name: "tableFixture" });
const instanceExtension = Extension.create({ name: "instanceFixture" });
const presetPluginExtension = Extension.create({ name: "presetPluginFixture" });
const userExtension = Extension.create({ name: "userPluginFixture" });
const developerExtension = Extension.create({ name: "developerPluginFixture" });
const contexts: ClassicEditorPresetContext[] = [];
const preset: ClassicEditorPreset = {
  id: "extension-fixture",
  features: { table: false },
  plugins: [{ id: "preset-plugin-fixture", extensions: [presetPluginExtension] }],
  resolveExtensions(context): QuireAnyExtension[] {
    contexts.push(context);
    return context.features.table === true ? [presetExtension, tableExtension] : [presetExtension];
  }
};
const plugins: ClassicEditorPlugin[] = [
  { id: "user-fixture", extensions: [userExtension] },
  { id: "developer-fixture", audience: "developer", extensions: [developerExtension] }
];

/**
 * @param extensions - Resolved extensions.
 * @returns Their names in order.
 */
function names(extensions: readonly QuireAnyExtension[]): string[] {
  return extensions.map(extension => extension.name);
}

describe("resolveClassicEditorExtensions", () => {
  it("orders preset, instance, then preset and instance plugin extensions as a mounted instance does", () => {
    expect(names(resolveClassicEditorExtensions({ preset, extensions: [instanceExtension], plugins })))
      .toEqual(["presetFixture", "instanceFixture", "presetPluginFixture", "userPluginFixture"]);
  });

  it("keeps developer plugin extensions on the developer surface", () => {
    expect(names(resolveClassicEditorExtensions({ preset, plugins, surfaceMode: "developer" })).slice(-2))
      .toEqual(["userPluginFixture", "developerPluginFixture"]);
  });

  it("merges feature overrides and passes a complete theme to the preset", () => {
    expect(names(resolveClassicEditorExtensions({ preset, features: { table: true } }))).toContain("tableFixture");
    expect(contexts.at(-1)?.features.table).toBe(true);
    expect(contexts.at(-1)?.theme.color.action.primary).toEqual(expect.any(String));
  });

  it("builds an unmounted editor from the default preset outside a browser", () => {
    const editor = createEditor({ extensions: resolveClassicEditorExtensions() });
    expect(editor.schema.nodes.paragraph).toBeDefined();
    editor.destroy();
  });
});
