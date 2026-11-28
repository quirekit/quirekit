import { applySourceEdits } from "../xml/edits";
import type { SourceEdit, SourceElement } from "../xml/types";

/**
 * Reads namespace declarations in scope at an element, nearest declaration first.
 * @param element - Element whose ancestors declare namespaces.
 * @returns Prefix to URI bindings, where the empty prefix is the default namespace.
 */
export function sourceNamespaceScope(element: SourceElement | undefined): Map<string, string> {
  const scope = new Map<string, string>();
  for (let node = element; node; node = node.parent) {
    for (const [name, attribute] of node.attributes) {
      const prefix = name === "xmlns" ? "" : name.startsWith("xmlns:") ? name.slice(6) : undefined;
      if (prefix !== undefined && !scope.has(prefix)) {
        scope.set(prefix, attribute.value);
      }
    }
  }
  return scope;
}

/**
 * Copies one retained element so it parses identically under another parent.
 * Only bindings the target context lacks are declared on the copied element; every other byte is kept.
 * @param text - Owning XML text.
 * @param element - Element to copy, including its subtree.
 * @param destination - Namespace bindings in scope where the copy is inserted.
 * @returns Self-contained XML fragment.
 */
export function copySourceElement(
  text: string,
  element: SourceElement,
  destination: ReadonlyMap<string, string>
): string {
  const source = sourceNamespaceScope(element);
  const own = new Set(
    [...element.attributes.keys()].filter(name => name === "xmlns" || name.startsWith("xmlns:"))
  );
  const declarations = [...source]
    .filter(
      ([prefix, uri]) =>
        !own.has(prefix ? `xmlns:${prefix}` : "xmlns") && destination.get(prefix) !== uri
    )
    .map(([prefix, uri]) => ` ${prefix ? `xmlns:${prefix}` : "xmlns"}="${escapeAttribute(uri)}"`);
  const offset = element.outerStart;
  const edits: SourceEdit[] = declarations.length
    ? [
        {
          start: element.insertAt - offset,
          end: element.insertAt - offset,
          value: declarations.join("")
        }
      ]
    : [];
  return applySourceEdits(text.slice(element.outerStart, element.outerEnd), edits);
}

/**
 * Writes a package path relative to the entry that references it.
 * @param owner - Referencing entry path.
 * @param path - Target package path.
 * @returns Relative OFD location.
 */
export function relativeSourceLocation(owner: string, path: string): string {
  const from = owner.split("/").slice(0, -1);
  const to = path.split("/");
  let shared = 0;

  while (shared < from.length && shared < to.length - 1 && from[shared] === to[shared]) {
    shared++;
  }
  return [...from.slice(shared).map(() => ".."), ...to.slice(shared)].join("/");
}

/**
 * Escapes a namespace URI for a double-quoted attribute.
 * @param value - Decoded URI.
 * @returns XML-safe attribute text.
 */
function escapeAttribute(value: string): string {
  return value.replace(/&/gu, "&amp;").replace(/"/gu, "&quot;").replace(/</gu, "&lt;");
}

/**
 * Finds the opening-tag prefix used for standard elements of one root.
 * @param root - Standard root element.
 * @returns Qualified-name prefix including the colon, or empty for a default namespace.
 */
export function sourcePrefix(root: SourceElement): string {
  return root.name.includes(":") ? root.name.split(":")[0] + ":" : "";
}
