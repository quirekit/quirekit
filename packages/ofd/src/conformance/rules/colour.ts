import { attributeValue, directText, walkElements } from "../xml/query";
import type { XmlElement } from "../xml/types";
import { arrayTokens, documentOf, reportClause, type ClauseContext } from "./context";

/** Channel count of each colour space type in table 25. */
const channelCounts: Readonly<Record<string, number>> = { GRAY: 1, RGB: 3, CMYK: 4 };

/**
 * Checks basic colour values and transparency (8.3, tables 25–27; 8.5 table 34).
 *
 * `Value` must hold one channel per component of the colour space in effect
 * (the referenced `ColorSpace`, else the document `DefaultCS`, else RGB), each an
 * integer in [0, 2^BPC − 1] written in decimal or as `#hex`. `Alpha` lies in [0, 255].
 *
 * @param context - Clause context.
 */
export function checkColours(context: ClauseContext): void {
  const spaces = new Map<string, Map<string, XmlElement>>();
  const defaults = new Map<string, string>();

  for (const { part, root } of context.parts) {
    const document = documentOf(context.documents, part) ?? "";
    walkElements(root, element => {
      if (element.local === "ColorSpace" && attributeValue(element, "ID") !== undefined) {
        const byId = spaces.get(document) ?? new Map<string, XmlElement>();
        spaces.set(document, byId);
        byId.set(String(Number(attributeValue(element, "ID"))), element);
      }
      if (element.local === "DefaultCS") {
        defaults.set(document, String(Number(directText(element).trim())));
      }
    });
  }
  for (const value of context.values) {
    if (value.attribute !== "Value" || value.type !== "ST_Array") {
      continue;
    }

    const document = documentOf(context.documents, value.part) ?? "";
    const reference = attributeValue(value.element, "ColorSpace") ?? defaults.get(document);
    const space =
      reference === undefined ? undefined : spaces.get(document)?.get(String(Number(reference)));
    const type = space ? (attributeValue(space, "Type") ?? "RGB") : "RGB";
    const bits = Number(space ? (attributeValue(space, "BitsPerComponent") ?? "8") : "8");
    const tokens = arrayTokens(value.value);
    const expected = channelCounts[type];

    if (expected !== undefined && tokens.length !== expected) {
      reportClause(
        context,
        value,
        "colour-channels",
        value.context,
        "8.3.2 表 26、表 27",
        `${type} 颜色应有 ${expected} 个通道，Value 给出 ${tokens.length} 个`
      );
      continue;
    }

    const limit = 2 ** bits - 1;
    const bad = tokens.find(token => {
      const number = token.startsWith("#") ? Number.parseInt(token.slice(1), 16) : Number(token);
      return (
        !(token.startsWith("#") || /^\d+$/u.test(token)) ||
        !Number.isInteger(number) ||
        number < 0 ||
        number > limit
      );
    });

    if (bad !== undefined) {
      reportClause(
        context,
        value,
        "colour-channel-value",
        value.context,
        "8.3.2 表 27",
        `通道值 "${bad}" 应为 0–${limit} 的整数（十进制或 #十六进制）`
      );
    }
  }
  for (const { part, root } of context.parts) {
    walkElements(root, (element, path, ancestors) => {
      const alpha = attributeValue(element, "Alpha");
      if (alpha === undefined || !/^[+-]?\d+$/u.test(alpha.trim())) {
        return;
      }

      const number = Number(alpha);

      if (number < 0 || number > 255) {
        reportClause(
          context,
          { part, path, element, ancestors },
          "alpha-range",
          `${element.local}@Alpha`,
          "8.3.2 表 26、8.5 表 34",
          `Alpha ${alpha} 超出 0–255`
        );
      }
    });
  }
}
