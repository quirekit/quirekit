/// <reference types="node" />
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "vue/compiler-sfc";
import { expect, it } from "vitest";

const packages = join(import.meta.dirname, "../../..");
type Template = NonNullable<ReturnType<typeof parse>["descriptor"]["template"]>;

type Children = NonNullable<Template["ast"]>["children"];
type Element = Extract<Children[number], { type: 1 }>;
type Binding = Extract<Element["props"][number], { type: 7 }>;
type Expression = Extract<Binding["exp"], { type: 4 }>;

/**
 * A bound object only counts as runtime styling if it consumes runtime values.
 * @param node - Vue's parsed expression, absent for a simple identifier.
 * @returns Whether the entire value can be represented in a stylesheet.
 */
function isConstant(node: Expression["ast"]): boolean {
  if (!node) return false;
  switch (node.type) {
    case "StringLiteral":
    case "NumericLiteral":
    case "BooleanLiteral":
    case "NullLiteral":
      return true;
    case "TemplateLiteral":
      return node.expressions.length === 0;
    case "ArrayExpression":
      return node.elements.every(isConstant);
    case "ObjectExpression":
      return node.properties.every(p => p.type === "ObjectProperty" && !p.computed && isConstant(p.value));
    default:
      return false;
  }
}

/**
 * Inspect template elements, including slots, without mistaking exported HTML for UI.
 * @param nodes - Children of the template or a nested element.
 * @returns Lines containing literal style attributes.
 */
function literalStyles(nodes: Children): number[] {
  const lines: number[] = [];
  for (const node of nodes) {
    if (node.type !== 1) continue;
    for (const prop of node.props) {
      if (prop.type === 6 && prop.name === "style") lines.push(prop.loc.start.line);
      if (prop.type === 7 && prop.name === "bind" && prop.arg?.type === 4 && prop.arg.content === "style"
        && prop.exp?.type === 4 && isConstant(prop.exp.ast)) lines.push(prop.loc.start.line);
    }
    lines.push(...literalStyles(node.children));
  }
  return lines;
}

it("distinguishes literal bindings from measurements and exported document markup", () => {
  const source = `<script setup>const html = '<p style="color:blue">Text</p>'</script>
<template>
  <div :style="{ width: measured }" />
  <template #body><div style="display: grid" /></template>
  <div :style="{ height: 'auto' }" />
  <div :style="position" />
</template>`;
  expect(literalStyles(parse(source).descriptor.template!.ast!.children)).toEqual([4, 5]);
});

it("keeps static presentation in shared recipes or product stylesheets", () => {
  const issues: string[] = [];
  const files = globSync("**/src/**/*.vue", {
    cwd: packages,
    exclude: ["**/node_modules/**", "**/dist/**", "**/fixtures/**"]
  });
  expect(files).toContain("ui/src/vue/button/button.vue");
  for (const file of files) {
    const { descriptor, errors } = parse(readFileSync(join(packages, file), "utf8"), { filename: file });
    if (errors.length) issues.push(`${file} cannot be parsed`);
    if (descriptor.styles.length) issues.push(`${file} contains a style block`);
    for (const line of literalStyles(descriptor.template?.ast?.children ?? [])) {
      issues.push(`${file}:${line} contains a literal style`);
    }
  }
  expect(issues).toEqual([]);
});
