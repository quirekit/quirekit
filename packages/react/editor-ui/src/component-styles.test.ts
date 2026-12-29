import { existsSync, globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

const packages = join(import.meta.dirname, "../../..");

/**
 * Identify even a constant mixed into a live measured rectangle. Both branches of a
 * compact/desktop switch belong in CSS when neither carries document data.
 * @param node - One value of a JSX style property.
 * @returns Whether the value can be expressed by a class or a state selector.
 */
function literal(node: ts.Expression): boolean {
  if (ts.isConditionalExpression(node)) return literal(node.whenTrue) && literal(node.whenFalse);
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) return literal(node.expression);
  return ts.isLiteralExpression(node) || ts.isIdentifier(node) && node.text === "undefined";
}

/**
 * @param source - Production component, excluding markup in strings and test fixtures.
 * @returns Locations where layout or paint bypasses a shared recipe.
 */
function inspect(source: ts.SourceFile) {
  const issues: number[] = [];
  const constants = new Map<string, ts.Expression>();
  /** @param node - JSX attribute value, including locally named style bags. */
  function inspectStyle(node: ts.Expression): void {
    if (ts.isIdentifier(node)) {
      const initializer = constants.get(node.text);
      if (initializer && ts.isObjectLiteralExpression(initializer)) inspectStyle(initializer);
    } else if (ts.isConditionalExpression(node)) {
      inspectStyle(node.whenTrue);
      inspectStyle(node.whenFalse);
    } else if (ts.isAsExpression(node) || ts.isParenthesizedExpression(node)) {
      inspectStyle(node.expression);
    } else if (literal(node) || ts.isObjectLiteralExpression(node) &&
      node.properties.some(prop => ts.isPropertyAssignment(prop) && literal(prop.initializer))) {
      issues.push(source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1);
    }
  }
  /** @param node - Component syntax tree. */
  function visit(node: ts.Node): void {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) constants.set(node.name.text, node.initializer);
    if (ts.isJsxAttribute(node) && node.name.getText(source) === "style" && node.initializer) {
      const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
      if (value) inspectStyle(value);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return issues;
}

it("keeps every React editor and Word Pro adapter on shared CSS, with only runtime measurements in JSX", () => {
  const files = globSync(["react/*/src/**/*.tsx", "classic-pro/src/react/**/*.tsx", "ui-react/src/**/*.tsx"], {cwd:packages})
    .filter(file => !/\.(test|spec)\.tsx$/.test(file));
  expect(files.some(file => file.endsWith("ribbon/header.tsx"))).toBe(true);
  // The public repository does not carry the commercial Word package.
  if (existsSync(join(packages, "classic-pro"))) expect(files.some(file => file.endsWith("home/fields.tsx"))).toBe(true);
  expect(files.flatMap(file => {
    const source = ts.createSourceFile(file, readFileSync(join(packages, file), "utf8"), ts.ScriptTarget.Latest, true);
    return inspect(source).map(line => file + ":" + line);
  })).toEqual([]);
});
