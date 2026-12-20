import { deepStrictEqual } from "node:assert";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// The two Ark adapters share their Zag state machines only at the same release.
const reactPackage = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const vuePackage = JSON.parse(readFileSync(new URL("../../ui/package.json", import.meta.url), "utf8"));
deepStrictEqual(reactPackage.dependencies["@ark-ui/react"], vuePackage.devDependencies["@ark-ui/vue"],
  "Upgrade the Vue and React Ark adapters together");

/** @param framework - UI adapter. @returns Resolved Ark version and normalized state-machine requirements. */
function adapter(framework) {
  const from = createRequire(new URL(framework === "react" ? "../package.json" : "../../ui/package.json", import.meta.url));
  const ark = from("@ark-ui/" + framework + "/package.json");
  const machines = Object.fromEntries(Object.entries(ark.dependencies)
    .filter(([name]) => name.startsWith("@zag-js/"))
    .map(([name, version]) => [name === "@zag-js/" + framework ? "adapter" : name, version]));
  return { version: ark.version, machines };
}

const reactAdapter = adapter("react");
deepStrictEqual(reactAdapter, adapter("vue"), "Resolved Ark releases and shared Zag machines must match");
deepStrictEqual(reactAdapter.version, reactPackage.dependencies["@ark-ui/react"]);
for (const dependency of ["@internationalized/date", "@zag-js/color-utils"]) {
  deepStrictEqual(reactPackage.dependencies[dependency], vuePackage.dependencies[dependency], "Align " + dependency);
}

const registry = JSON.parse(readFileSync(new URL("../tests/components.json", import.meta.url), "utf8"));
const vue = fileURLToPath(new URL("../../ui/src/vue/index.ts", import.meta.url));
const react = fileURLToPath(new URL("../src/index.ts", import.meta.url));

// Read source barrels before any project builds. Only the public component names
// are compared here. Runtime contracts use both renderers in the paired tests.
const program = ts.createProgram([vue, react], {
  types: [], noLib: true, moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX
});
const checker = program.getTypeChecker();

/** @param entry - Absolute source barrel. @returns Public component exports, excluding type-only contracts. */
function components(entry) {
  const module = checker.getSymbolAtLocation(program.getSourceFile(entry));
  return checker.getExportsOfModule(module)
    .filter(symbol => /^Quire[A-Z]/.test(symbol.name))
    .filter(symbol => (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol).flags & ts.SymbolFlags.Value)
    .map(symbol => symbol.name).sort();
}

deepStrictEqual(components(vue), registry.paired, "A Vue component change needs the same React export and examples");
deepStrictEqual(components(react), registry.paired);
console.log(`QuireKit UI: ${registry.paired.length} paired exports, no framework-specific omissions.`);
