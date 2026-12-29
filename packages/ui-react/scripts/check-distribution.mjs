import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { createElement } from "react";
import { renderToString as renderReact } from "react-dom/server";
import { createRequire } from "node:module";
import * as react from "@quirekit/ui-react";
import * as vue from "@quirekit/ui/vue";
import { missingInputs } from "./contracts.mjs";

// Vue's renderSlot and the server renderer must use the same runtime instance.
const fromVueAdapter = createRequire(import.meta.resolve("@quirekit/ui/vue"));
const { h } = fromVueAdapter("vue");
const { renderToString: renderVue } = fromVueAdapter("vue/server-renderer");
const expected = JSON.parse(readFileSync(new URL("../tests/components.json", import.meta.url), "utf8"));
const dist = new URL("../dist/", import.meta.url);
/** @param adapter - Public runtime namespace. @returns Sorted component exports. */
const components = adapter => Object.keys(adapter).filter(name => /^Quire[A-Z]/.test(name)).sort();
assert.deepEqual(components(react), expected.paired);
assert.deepEqual(components(vue), expected.paired);
assert.deepEqual(missingInputs(vue), [], "Vue props and events must remain available to React consumers");
// Leaving the controlled value in place must not mask a missing change handler.
assert.deepEqual(missingInputs(
  { QuireSelect: { props: { modelValue: String }, emits: ["update:modelValue"] } },
  new Map([["QuireSelect", ["value"]]])
), ["QuireSelect.update:modelValue -> onValueChange"]);
// Vue's two setup()-only provide functions map to React providers. Every other runtime helper must ship in both builds.
assert.deepEqual(Object.keys(vue).filter(name => !(name in react)).sort(),
  ["provideQuireInheritedThemePortals", "provideQuireOverlayHost"]);
assert.deepEqual(readFileSync(new URL("styles.css", dist)),
  readFileSync(new URL(import.meta.resolve("@quirekit/unocss-preset/quirekit.css"))));

// Check the emitted declarations as well as executable chunks. A workspace can
// accidentally satisfy an undeclared dependency that a clean application lacks.
for (const file of readdirSync(dist).filter(name => /\.(mjs|mts)$/.test(name))) {
  const source = readFileSync(new URL(file, dist), "utf8");
  assert.doesNotMatch(source, /["'](?:vue|@vue\/[^"']+|@ark-ui\/vue[^"']*|@quirekit\/ui(?:\/[^"']*)?)["']/, file);
}

/** @param html - Rendered Save button. @param props - Expected interaction state, with native form submission off. */
function checkButton(html, props) {
  const root = html.slice(0, html.indexOf(">"));
  assert.match(root, /\stype="button"/);
  assert.equal(root.includes('aria-busy="true"'), !!props.busy);
  assert.equal(root.includes("aria-busy="), !!props.busy);
  assert.equal(/\sdisabled(?:=|\s|$)/.test(root), !!(props.disabled || props.busy));
  assert.equal(html.includes("qk-button__spinner"), !!props.busy);
  assert.match(html.replace(/<!--.*?-->/g, ""), /data-slot="label"[^>]*>Save/);
}

// The same accessible contract must hold even if both renderers change together.
assert.throws(() => checkButton('<button type="submit"><span data-slot="label">Save</span></button>', {}),
  { code: "ERR_ASSERTION", operator: "match" });
for (const props of [{}, { disabled: true }, { busy: true }, { block: true, variant: "link" }]) {
  const markup = [
    renderReact(createElement(react.QuireButton, props, "Save")),
    await renderVue(h(vue.QuireButton, props, () => "Save"))
  ];
  for (const html of markup) checkButton(html, props);
  assert.equal(markup[0].match(/class="([^"]+)"/)?.[1], markup[1].match(/class="([^"]+)"/)?.[1]);
}

const result = await build({
  stdin: { contents: 'export { QuireButton } from "@quirekit/ui-react"', resolveDir: fileURLToPath(new URL("..", import.meta.url)) },
  bundle: true, write: false, minify: true, format: "esm", platform: "browser", external: ["react", "react-dom"]
});
const button = result.outputFiles[0];
assert.doesNotMatch(button.text, /qk-toolbar|fileText|qk-dialog__|qk-select__|qk-tooltip__/);
console.log(`React distribution verified. Button with React external: ${button.contents.length} minified JS bytes.`);
