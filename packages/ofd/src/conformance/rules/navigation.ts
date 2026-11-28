import { attributeValue, childElements, directText, walkElements } from "../xml/query";
import {
  arrayTokens,
  directoryOf,
  documentOf,
  reportClause,
  resolveLocation,
  type ClauseContext,
  type IssueSite,
  type ParsedPart
} from "./context";

/** Page box as `[x, y, width, height]` in millimetres. */
type Box = readonly [number, number, number, number];

/** Rounding allowance for coordinates written with limited precision, in millimetres. */
const tolerance = 0.01;

/**
 * Checks navigation clauses of chapter 14 that the schemas cannot express.
 *
 * - Table 54: a destination lies on its target page; a `FitR` rectangle runs from its top-left to its bottom-right corner.
 * - Table 56: a `URI` action names a location without blanks or control characters; a jump inside the document is a `Goto`
 *   (14.2), not a URI that holds only a fragment.
 *
 * @param context - Clause context.
 */
export function checkNavigation(context: ClauseContext): void {
  const boxes = pageBoxes(context);
  for (const { part, root } of context.parts) {
    const document = documentOf(context.documents, part) ?? "";
    walkElements(root, (element, path, ancestors) => {
      const site = { part, path, element, ancestors };
      if (element.local === "Dest") {
        checkDestinationPlace(
          context,
          site,
          boxes.get(`${document}\u0000${attributeValue(element, "PageID")?.trim()}`)
        );
      }
      if (element.local === "URI" && ancestors.at(-1)?.local === "Action") {
        checkUri(context, site, attributeValue(element, "URI"));
      }
    });
  }
}

/**
 * Reports a destination outside its page, or a `FitR` rectangle whose corners are swapped.
 *
 * @param context - Clause context.
 * @param site - The `Dest` element.
 * @param box - Physical box of the target page, when the page resolves.
 */
function checkDestinationPlace(
  context: ClauseContext,
  site: IssueSite,
  box: Box | undefined
): void {
  const value = (name: string) => {
    const text = attributeValue(site.element, name);
    return text === undefined || !Number.isFinite(Number(text)) ? undefined : Number(text);
  };
  const [left, top, right, bottom] = ["Left", "Top", "Right", "Bottom"].map(value);

  if (
    attributeValue(site.element, "Type") === "FitR" &&
    left !== undefined &&
    top !== undefined &&
    right !== undefined &&
    bottom !== undefined &&
    (right <= left || bottom <= top)
  ) {
    reportClause(
      context,
      site,
      "dest-fitr-rect",
      "Dest@FitR",
      "14.2 表 54",
      `FitR 目标区域应从左上角 (${left}, ${top}) 到右下角 (${right}, ${bottom})，右边和下边要大于左边和上边`
    );
  }
  if (!box) {
    return;
  }

  const [x, y, width, height] = box;
  const outside = [
    ["Left", left, x, x + width],
    ["Right", right, x, x + width],
    ["Top", top, y, y + height],
    ["Bottom", bottom, y, y + height]
  ] as const;

  for (const [name, coordinate, low, high] of outside) {
    if (
      coordinate !== undefined &&
      (coordinate < low - tolerance || coordinate > high + tolerance)
    ) {
      reportClause(
        context,
        site,
        "dest-outside-page",
        `Dest@${name}`,
        "14.2 表 54",
        `目标区域的 ${name}=${coordinate} 不在目标页面 [${low}, ${high}] 内`
      );
    }
  }
}

/**
 * Reports a URI action whose location cannot be followed, or that should be a jump inside the document.
 *
 * @param context - Clause context.
 * @param site - The `URI` element.
 * @param uri - Its `URI` attribute.
 */
function checkUri(context: ClauseContext, site: IssueSite, uri: string | undefined): void {
  if (uri === undefined) {
    return;
  }
  if (uri.trim() === "") {
    reportClause(context, site, "uri-empty", "URI@URI", "14.4 表 56", "URI 动作的目标位置为空");
  } else if (/[\s\u0000-\u001F\u007F]/u.test(uri)) {
    reportClause(
      context,
      site,
      "uri-syntax",
      "URI@URI",
      "14.4 表 56、RFC 3986",
      `URI "${uri}" 含空白或控制字符，应先做百分号编码`
    );
  } else if (uri.startsWith("#") && attributeValue(site.element, "Base") === undefined) {
    reportClause(
      context,
      site,
      "uri-internal",
      "URI@URI",
      "14.2、14.4",
      `URI "${uri}" 只有片段，是文档内跳转；文档内跳转应写成 Goto（Dest 或 Bookmark）`
    );
  }
}

/**
 * Resolves the physical box of every page: the page's own `Area`, else that of its first template that declares one,
 * else the document's `PageArea` (7.7 table 12).
 *
 * @param context - Clause context.
 * @returns Boxes keyed by document directory and page ID.
 */
function pageBoxes(context: ClauseContext): Map<string, Box> {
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
