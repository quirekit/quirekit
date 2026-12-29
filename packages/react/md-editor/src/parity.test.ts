import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** @param directory - Native view sources in this checkout. @returns The active component code, excluding tests. */
function source(directory: string): string {
  const root = fileURLToPath(new URL(directory, import.meta.url));
  return readdirSync(root, {recursive:true, encoding:"utf8"}).filter(name => /\.(vue|tsx?)$/.test(name) && !name.includes(".test."))
    .map(name => readFileSync(join(root, name), "utf8")).join("\n");
}

/** @param code - Adapter source. @param pattern - Capture one aspect of a public rendering contract. @returns Distinct symbols independent of syntax order. */
function uses(code: string, pattern: RegExp) {
  return new Set([...code.matchAll(pattern)].map(match => match[1]!));
}

describe("native Markdown controls", () => {
  it.each([
    ["controls/code.vue", "controls/code.tsx", /\b(mdCodePicker|editorInput|readMdCode)\(/g],
    ["shortcuts/dialog.vue", "toolbar/shortcuts.tsx", /\b(mdShortcutGroups|mdShortcutKeys)\(/g],
    ["search/panel.vue", "controls/search.tsx", /\b(mdSearchPanel|bindMdSearchMode|focusMdSearchField)\(/g],
    ["mobile/dock.vue", "toolbar/mobile.tsx", /\b(createMdMobileTools|mobileFormatRows|mobileFileDirectory|mobileListPoint|mobileListItems)\(/g],
    ["toolbar/style-field.vue", "toolbar/style.tsx", /\b(commitMdHeading|mdHeadingItems|editorInput)\(/g],
  ] as const)("shares components and commands for %s", (view, component, actions) => {
    const vue = readFileSync(new URL("../../../md-editor/editor/src/vue/" + view, import.meta.url), "utf8");
    const react = readFileSync(new URL("./" + component, import.meta.url), "utf8");
    for (const pattern of [/<(Quire[A-Z]\w+)(?=[\s/>])/g, actions]) {
      const expected = uses(vue, pattern);
      expect(expected.size).toBeGreaterThan(0);
      expect(uses(react, pattern)).toEqual(expected);
    }
  });
  it("reuses shortcut, image and preview utility classes", () => {
    const sourceOf = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");
    for (const [view, component] of [["shortcuts/dialog", "toolbar/shortcuts"], ["controls/image", "controls/renderers"],
      ["controls/preview", "controls/renderers"]]) {
      const vue = sourceOf("../../../md-editor/editor/src/vue/" + view + ".vue");
      const react = sourceOf("./" + component + ".tsx");
      const classes = uses(vue, /\bclass="([^"]+)"/g);
      expect(classes.size).toBeGreaterThan(0);
      for (const name of classes) expect(react).toContain('className="' + name + '"');
    }
  });
  it("uses matching document property controls, selectors and snapshot operations", () => {
    const vue = source("../../../md-editor/editor/src/vue/properties/");
    const react = source("./properties/");
    for (const pattern of [/<(Quire[A-Z]\w+)(?=[\s/>])/g, /\b(md-properties[\w-]*|data-property-[\w-]+)/g,
      /\b(mdProperty\w+|watchMdPropertyOverflow|removeMdProperty|saveMdProperty)\(/g]) {
      const expected = uses(vue, pattern);
      expect(expected.size).toBeGreaterThan(0);
      expect(uses(react, pattern)).toEqual(expected);
    }
  });
  it("routes native panel toggles and navigation through the same mounted document", () => {
    const vue = source("../../../md-editor/editor/src/vue/panels/") +
      readFileSync(new URL("../../../md-editor/editor/src/vue/editor.vue", import.meta.url), "utf8");
    const react = readFileSync(new URL("./workspace/panels.tsx", import.meta.url), "utf8");
    for (const pattern of [/\b(mdPanelButtons|mdPanelActions)\(/g, /\b(md-editor__panel(?:-toggles)?)\b/g]) {
      const expected = uses(vue, pattern);
      expect(expected.size).toBe(2);
      expect(uses(react, pattern)).toEqual(expected);
    }
  });
  it("projects activity, version controls and restoration from the same Markdown operations", () => {
    const vue = source("../../../md-editor/editor/src/vue/activity/");
    const react = source("./history/");
    for (const flag of ["busy", "state.saving", "state.loading"]) {
      expect(vue).toContain(':busy="' + flag + '"');
      expect(react).toContain("busy={" + flag + "}");
    }
    for (const pattern of [/<(Quire(?!Dialog)\w+|MdEditor|EditorUIActivityTimeline)(?=[\s/>])/g,
      /(?<![\w-])(md-(?:activity|version)[\w-]*|data-md-(?:activity|version)[\w-]*)/g,
      /\b(mdVersionView|mdVersionPatch|readMdVersion|restoreMdVersion|describeActivity|locateActivity|getMdVersions)\(/g]) {
      const expected = uses(vue, pattern);
      expect(expected.size).toBeGreaterThan(0);
      expect(uses(react, pattern)).toEqual(expected);
    }
  });
});
