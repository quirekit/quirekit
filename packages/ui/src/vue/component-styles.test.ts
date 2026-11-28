/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, it } from "vitest";

/** @param directory - Directory to list. @returns Every `.vue` file below it, skipping fixture directories. */
function components(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory()
    ? entry.name === "fixtures" ? [] : components(join(directory, entry.name))
    : entry.name.endsWith(".vue") ? [join(directory, entry.name)] : []);
}

it("keeps component appearance in the style preset: no component carries a <style> block", () => {
  // Hosts that consume the built package do not receive component stylesheets; recipes in @quirekit/unocss-preset do reach them.
  const root = import.meta.dirname, styled = components(root).filter(file => /<style[\s>]/u.test(readFileSync(file, "utf8")));
  expect(styled.map(file => relative(root, file))).toEqual([]);
});
