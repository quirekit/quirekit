import { attributeValue, childElements, directText } from "../../xml/query";
import { arrayTokens, directoryOf, documentOf, resolveLocation, type ClauseContext, type ParsedPart } from "../context";

/** Page box as `[x, y, width, height]` in millimetres. */
export type Box = readonly [number, number, number, number];

/**
 * Resolves the physical box of every page: the page's own `Area`, else that of its first template that declares one,
 * else the document's `PageArea` (7.7 table 12).
 *
 * @param context - Clause context.
 * @returns Boxes keyed by document directory and page ID.
 */
export function pageBoxes(context: ClauseContext): Map<string, Box> {
  const parts = new Map(context.parts.map(part => [part.part, part.root]));
  const boxes = new Map<string, Box>();

  for (const { part, root } of context.parts.filter(entry => entry.root.local === "Document")) {
    const directory = directoryOf(part);
    const document = documentOf(context.documents, part) ?? "";
    const common = childElements(root).find(child => child.local === "CommonData");
    const fallback = physicalBox(
      common && childElements(common).find(child => child.local === "PageArea")
    );
    const templates = new Map(
      (common ? childElements(common) : [])
        .filter(child => child.local === "TemplatePage")
        .map(
          template =>
            [
              attributeValue(template, "ID")?.trim() ?? "",
              pageArea(parts, directory, attributeValue(template, "BaseLoc"))
            ] as const
        )
    );
    const pages = childElements(root).find(child => child.local === "Pages");

    for (const page of pages ? childElements(pages).filter(child => child.local === "Page") : []) {
      const location = attributeValue(page, "BaseLoc");
      const content =
        location === undefined ? undefined : parts.get(resolveLocation(directory, location) ?? "");
      const own = physicalBox(
        content && childElements(content).find(child => child.local === "Area")
      );
      const inherited = content
        ? childElements(content)
            .filter(child => child.local === "Template")
            .map(template => templates.get(attributeValue(template, "TemplateID")?.trim() ?? ""))
            .find(Boolean)
        : undefined;
      const box = own ?? inherited ?? fallback;

      if (box) {
        boxes.set(`${document}\u0000${attributeValue(page, "ID")?.trim()}`, box);
      }
    }
  }
  return boxes;
}

/**
 * Reads the physical box of the page part a location points at.
 *
 * @param parts - Parsed parts by path.
 * @param directory - Directory the location is relative to.
 * @param location - `BaseLoc` as written.
 * @returns Its `Area/PhysicalBox`, when declared.
 */
function pageArea(
  parts: ReadonlyMap<string, ParsedPart["root"]>,
  directory: string,
  location: string | undefined
): Box | undefined {
  const root =
    location === undefined ? undefined : parts.get(resolveLocation(directory, location) ?? "");
  return physicalBox(root && childElements(root).find(child => child.local === "Area"));
}

/**
 * Reads the `PhysicalBox` of an area element.
 *
 * @param area - `Area` or `PageArea` element.
 * @returns The box, or undefined when absent or malformed.
 */
function physicalBox(area: ParsedPart["root"] | undefined): Box | undefined {
  const element = area && childElements(area).find(child => child.local === "PhysicalBox");
  const numbers = element ? arrayTokens(directText(element)).map(Number) : [];
  return numbers.length === 4 && numbers.every(Number.isFinite)
    ? (numbers as unknown as Box)
    : undefined;
}
