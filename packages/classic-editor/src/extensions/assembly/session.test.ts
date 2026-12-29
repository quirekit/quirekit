// @vitest-environment node
import { createEditor, Extension, resolveExtensions, type QuireAnyExtension } from "@quirekit/core";
import { expect, it } from "vitest";
import { ClassicEditorKit } from "../kit";
import { classicDocumentDefaults, createClassicSessionExtensions } from "./session";

/** @param entries - Unmounted document preset. @returns Actual registration order. */
function names(entries: readonly QuireAnyExtension[]) {
  return resolveExtensions(entries).map(extension => extension.name);
}

it("gives a native host and the Vue presentation kit the same schema, commands and mark order", () => {
  const native = createClassicSessionExtensions();
  const mounted = classicDocumentDefaults(ClassicEditorKit);
  expect(names(native)).toEqual(names(mounted));
  expect(names(native)).toEqual(expect.arrayContaining(["search", "link", "classicEditorClipboard", "classicEditorFormatting"]));
  expect(new Set(names(native)).size).toBe(names(native).length);
  const first = createEditor({ extensions: native });
  const second = createEditor({ extensions: mounted, content: first.getJSON() });
  try {
    expect(Object.keys(first.schema.marks)).toEqual(Object.keys(second.schema.marks));
    expect(Object.keys(first.schema.nodes)).toEqual(Object.keys(second.schema.nodes));
    expect(Object.keys(first.commands).sort()).toEqual(Object.keys(second.commands).sort());
    for (const editor of [first, second]) {
      expect(editor.commands.toggleBold()).toBe(true);
      expect(editor.commands.toggleItalic()).toBe(true);
      expect(editor.commands.insertContent("One")).toBe(true);
    }
    expect(first.getJSON()).toEqual(second.getJSON());
  } finally {
    first.destroy();
    second.destroy();
  }
});

it("reserves nested default slots for host providers without changing a second session", () => {
  const overrides = ["search", "link", "fontFamily", "blockInteraction", "heading"].map(name => Extension.create({ name }));
  const session = createClassicSessionExtensions(undefined, overrides);
  const configured = session.map(entry => entry.configure({}));
  for (const provider of overrides) {
    expect(resolveExtensions(session).filter(entry => entry.name === provider.name)).toEqual([provider]);
    expect(names(configured).filter(name => name === provider.name)).toHaveLength(1);
    expect(names(createClassicSessionExtensions())).toContain(provider.name);
  }
});

it("keeps disabled and full presets in charge of their own schema and caller order", () => {
  const own = Extension.create({ name: "own" }), extra = Extension.create({ name: "extra" });
  const replacement = own.configure({});
  expect(createClassicSessionExtensions([], [extra])).toEqual([extra]);
  expect(createClassicSessionExtensions([own], [replacement, extra])).toEqual([replacement, extra]);
  expect(createClassicSessionExtensions([own], [extra], [replacement])).toEqual([extra, replacement]);
});
