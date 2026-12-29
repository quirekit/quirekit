/// <reference types="node" />
import { globSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { preProcessFile } from "typescript";
import { expect, it } from "vitest";

const root = import.meta.dirname;
const domains = ["workspace", "formatting"];

/**
 * Covers imports, re-exports and type references, including erased framework types.
 * @param file - Absolute path of a shared controller or contract.
 * @param source - TypeScript source.
 * @returns Dependencies that couple an entry to a renderer or product.
 */
function forbiddenImports(file: string, source: string): string[] {
  return preProcessFile(source, true, true).importedFiles.map(item => item.fileName).filter(name => {
    if (name === "@quirekit/ui/shared" || name === "@quirekit/extension-underline") return false;
    if (!name.startsWith(".") || name.endsWith(".vue")) return true;
    const target = resolve(dirname(file), name);
    return !domains.some(domain => target === join(root, domain) || target.startsWith(join(root, domain) + sep));
  });
}

it("keeps workspace and formatting controllers independent of Vue, product sessions and license checks", () => {
  for (const domain of domains) {
    for (const file of globSync("**/*.ts", { cwd: join(root, domain) })) {
      if (file.endsWith(".test.ts")) continue;
      const path = join(root, domain, file);
      expect(forbiddenImports(path, readFileSync(path, "utf8")), path).toEqual([]);
    }
  }
});

it("detects framework types, adapter re-exports and lazy product imports", () => {
  const source = `
    import type { Ref } from "vue";
    import { QuireButton } from "@quirekit/ui";
    import { QuireButton as ReactButton } from "@quirekit/ui-react";
    export * from "../vue/workspace";
    const policy = import("@quirekit/license");
  `;
  expect(forbiddenImports(join(root, "workspace", "example.ts"), source)).toEqual([
    "vue", "@quirekit/ui", "@quirekit/ui-react", "../vue/workspace", "@quirekit/license"
  ]);
});
