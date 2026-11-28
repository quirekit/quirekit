import { attributeValue, childElements, directText, walkElements } from "../xml/query";
import { directoryOf, reportClause, resolveLocation, type ClauseContext } from "./context";

/** Event each action owner requires (tables 5, 12 and 34). */
const ownerEvents: Readonly<Record<string, string>> = {
  Document: "DO",
  Page: "PO",
  TextObject: "CLICK",
  PathObject: "CLICK",
  ImageObject: "CLICK",
  CompositeObject: "CLICK"
};

/** Document usages listed in table 4; the schema leaves `DocUsage` as a plain string. */
const documentUsages = new Set(["Normal", "EBook", "ENewsPaper", "EMagzine"]);

/**
 * Checks package-wide clauses of chapters 6, 7, 11 and 14 that XSD cannot express.
 *
 * - 7.1: every XML part declares `xmlns:ofd` on its root and prefixes OFD elements with `ofd`.
 * - Table 1: the package holds `OFD.xml`.
 * - Table 4: `DocID` is a 32-character UUID; `DocUsage` is Normal, EBook, ENewsPaper or EMagzine.
 * - Tables 5, 12, 34: document, page and graphic-unit actions use DO, PO and CLICK.
 * - Table 54: `FitR` destinations give all four edges; `Zoom` is 0 or within [0.1, 64].
 *
 * @param context - Clause context.
 */
export function checkDocumentClauses(context: ClauseContext): void {
  if (!context.entries.has("OFD.xml")) {
    context.issues.push({
      source: "clause",
      rule: "clause:entry-missing",
      part: "OFD.xml",
      path: "/",
      context: "OFD.xml",
      basis: "6.2 表 1",
      message: "包内必须有且只有一个 OFD.xml"
    });
  }
  for (const { part, root } of context.parts) {
    const declared = root.attributes.find(attribute => attribute.qname === "xmlns:ofd");
    const prefixes = new Set<string>();
    walkElements(root, (element, path, ancestors) => {
      const site = { part, path, element, ancestors };
      const colon = element.qname.indexOf(":");

      if (element.namespace === root.namespace) {
        prefixes.add(colon < 0 ? "" : element.qname.slice(0, colon));
      }
      if (element.local === "DocID" && directText(element).trim().length !== 32) {
        reportClause(
          context,
          site,
          "doc-id",
          "DocInfo/DocID",
          "7.4 表 4",
          `DocID "${directText(element).trim()}" 不是 32 个字符的 UUID`
        );
      }
      if (element.local === "DocUsage" && !documentUsages.has(directText(element).trim())) {
        reportClause(
          context,
          site,
          "doc-usage",
          "DocInfo/DocUsage",
          "7.4 表 4",
          `DocUsage "${directText(element).trim()}" 不是 Normal、EBook、ENewsPaper、EMagzine 之一`
        );
      }
      if (element.local === "Action") {
        checkActionEvent(context, site);
      }
      if (element.local === "Dest") {
        checkDestination(context, site);
      }
    });
    const foreign = [...prefixes].filter(prefix => prefix !== "ofd");

    if (!declared || foreign.length > 0) {
      const used = foreign.map(prefix => prefix || "（默认命名空间）").join("、");
      reportClause(
        context,
        { part, path: `/${root.local}`, element: root, ancestors: [] },
        "namespace-prefix",
        foreign.length > 0
          ? `prefix:${foreign.map(prefix => prefix || "default").join("|")}`
          : "prefix:undeclared",
        "7.1 命名空间",
        `${declared ? "" : "根节点未声明 xmlns:ofd；"}${used ? `元素使用了前缀 ${used}，` : ""}标准要求标识为 ofd`
      );
    }
  }
}

/**
 * Checks that an action's event matches the object that owns it.
 *
 * @param context - Clause context.
 * @param site - The `Action` element.
 */
function checkActionEvent(context: ClauseContext, site: Parameters<typeof reportClause>[1]): void {
  const owner = site.ancestors.at(-2)?.local;
  const expected = owner === undefined ? undefined : ownerEvents[owner];
  const event = attributeValue(site.element, "Event");

  if (expected !== undefined && event !== undefined && event !== expected) {
    reportClause(
      context,
      site,
      "action-event",
      `${owner}/Action@Event`,
      "14.1 表 52、表 5/12/34",
      `${owner} 的动作事件应为 ${expected}，实际为 ${event}`
    );
  }
}

/**
 * Checks the attribute combination of a destination.
 *
 * @param context - Clause context.
 * @param site - The `Dest` element.
 */
function checkDestination(context: ClauseContext, site: Parameters<typeof reportClause>[1]): void {
  const type = attributeValue(site.element, "Type");

  if (
    type === "FitR" &&
    ["Left", "Top", "Right", "Bottom"].some(
      edge => attributeValue(site.element, edge) === undefined
    )
  ) {
    reportClause(
      context,
      site,
      "dest-fitr",
      "Dest@FitR",
      "14.2 表 54",
      "FitR 目标区域应给出 Left、Top、Right、Bottom"
    );
  }

  const zoom = attributeValue(site.element, "Zoom");

  if (zoom !== undefined && Number(zoom) !== 0 && (Number(zoom) < 0.1 || Number(zoom) > 64)) {
    reportClause(
      context,
      site,
      "dest-zoom",
      "Dest@Zoom",
      "14.2 表 54",
      `Zoom ${zoom} 应为 0 或在 [0.1, 64.0] 内`
    );
  }
}

/**
 * Checks embedded font files and image media against their declared formats.
 *
 * Table 44 requires embedded fonts in OpenType format (TrueType or CFF outlines,
 * not WOFF); table 19 lists BMP, JPEG, PNG, TIFF and AVS media, and a declared
 * `Format` must match the data.
 *
 * @param context - Clause context.
 */
export function checkResourceFiles(context: ClauseContext): void {
  for (const { part, root } of context.parts) {
    if (root.local !== "Res") {
      continue;
    }
    const base =
      resolveLocation(directoryOf(part), attributeValue(root, "BaseLoc") ?? "") ??
      directoryOf(part);
    walkElements(root, (element, path, ancestors) => {
      const site = { part, path, element, ancestors };
      const file = childElements(element).find(
        child => child.local === "FontFile" || child.local === "MediaFile"
      );

      if (!file) {
        return;
      }

      const target = resolveLocation(base, directText(file).trim());
      const bytes = target === undefined ? undefined : context.entries.get(target);

      if (!bytes) {
        return;
      }

      const signature = sniff(bytes);

      if (file.local === "FontFile" && !["truetype", "cff", "collection"].includes(signature)) {
        reportClause(
          context,
          site,
          "font-format",
          "Font/FontFile",
          "11.1 表 44",
          `内嵌字型文件 ${target} 是 ${signature}，标准要求 OpenType 格式`
        );
      }

      const format = attributeValue(element, "Format")?.toUpperCase();

      if (file.local === "MediaFile" && attributeValue(element, "Type") === "Image") {
        const actual = { png: "PNG", jpeg: "JPEG", bmp: "BMP", tiff: "TIFF" }[signature];
        if (actual === undefined) {
          reportClause(
            context,
            site,
            "media-format",
            "MultiMedia/MediaFile",
            "7.9 表 19",
            `图像文件 ${target} 不是 BMP/JPEG/PNG/TIFF（识别为 ${signature}）`
          );
        } else if (
          format !== undefined &&
          format !== actual &&
          !(format === "JPG" && actual === "JPEG")
        ) {
          reportClause(
            context,
            site,
            "media-format",
            "MultiMedia@Format",
            "7.9 表 19",
            `声明格式 ${format} 与文件实际格式 ${actual} 不符`
          );
        }
      }
    });
  }
}

/**
 * Identifies a font or image container by its leading bytes.
 *
 * @param bytes - File bytes.
 * @returns Short format label, or `unknown`.
 */
function sniff(bytes: Uint8Array): string {
  const head = String.fromCharCode(...bytes.slice(0, 4));
  if (head === "\u0000\u0001\u0000\u0000" || head === "true") {
    return "truetype";
  }
  if (head === "OTTO") {
    return "cff";
  }
  if (head === "ttcf") {
    return "collection";
  }
  if (head === "wOFF" || head === "wOF2") {
    return head === "wOFF" ? "WOFF" : "WOFF2";
  }
  if (head === "\u0089PNG") {
    return "png";
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    return "jpeg";
  }
  if (head.startsWith("BM")) {
    return "bmp";
  }
  if (head === "II*\u0000" || head === "MM\u0000*") {
    return "tiff";
  }
  return "unknown";
}
