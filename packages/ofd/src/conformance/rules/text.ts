import { attributeValue, childElements, directText, walkElements } from "../xml/query";
import type { XmlElement } from "../xml/types";
import {
  arrayTokens,
  numberPattern,
  reportClause,
  type ClauseContext,
  type IssueSite
} from "./context";

/**
 * Checks text positioning and glyph mapping inside every text object (11.2–11.4).
 *
 * - The first `TextCode` of an object must carry `X` and `Y` (table 46).
 * - `DeltaX`/`DeltaY` hold one offset between each pair of adjacent characters,
 *   so n−1 values for n characters; more is a deviation, fewer is left
 *   undefined by the table and reported separately. GB/T 33190-2016 defines
 *   no `g` abbreviation for them (table 46, `ST_Array` in table 2).
 * - A `CGTransform` maps characters of the `TextCode` that follows it:
 *   `CodePosition + CodeCount` must stay inside that code, both counts are at
 *   least 1, and `Glyphs` lists exactly `GlyphCount` indexes (table 48).
 *
 * Characters are counted as Unicode scalar values after decoding `\XXXX` escapes.
 *
 * @param context - Clause context.
 */
export function checkText(context: ClauseContext): void {
  for (const { part, root } of context.parts) {
    walkElements(root, (element, path, ancestors) => {
      if (!childElements(element).some(child => child.local === "TextCode")) {
        return;
      }
      checkTextObject(context, { part, path, element, ancestors });
    });
  }
}

/**
 * Checks one element of type `CT_Text`.
 *
 * @param context - Clause context.
 * @param site - The text element.
 */
function checkTextObject(context: ClauseContext, site: IssueSite): void {
  const owner = site.element.local;
  const codes = childElements(site.element).filter(child => child.local === "TextCode");
  const first = codes[0]!;
  const firstSite = childSite(site, first, 0);

  for (const axis of ["X", "Y"]) {
    if (attributeValue(first, axis) === undefined) {
      reportClause(
        context,
        firstSite,
        "textcode-first-position",
        `${owner}/TextCode@${axis}`,
        "11.3 表 46",
        `文字对象的第一个 TextCode 必须给出 ${axis}`
      );
    }
  }

  let pending: { readonly element: XmlElement; readonly site: IssueSite }[] = [];
  let codeIndex = 0;
  let transformIndex = 0;
  childElements(site.element).forEach(child => {
    if (child.local === "CGTransform") {
      pending.push({ element: child, site: childSite(site, child, transformIndex) });
      transformIndex += 1;
      return;
    }
    if (child.local !== "TextCode") {
      return;
    }

    const codeSite = childSite(site, child, codeIndex);
    codeIndex += 1;
    const length = characterCount(directText(child));

    for (const axis of ["DeltaX", "DeltaY"]) {
      checkDeltas(context, codeSite, owner, axis, attributeValue(child, axis), length);
    }
    for (const transform of pending) {
      checkTransform(context, transform.site, transform.element, owner, length);
    }

    pending = [];
  });
}

/**
 * Checks one `DeltaX` or `DeltaY` queue.
 *
 * @param context - Clause context.
 * @param site - The owning `TextCode`.
 * @param owner - Local name of the text element.
 * @param axis - Attribute name.
 * @param value - Attribute value, if present.
 * @param length - Character count of the `TextCode`.
 */
function checkDeltas(
  context: ClauseContext,
  site: IssueSite,
  owner: string,
  axis: string,
  value: string | undefined,
  length: number
): void {
  if (value === undefined) {
    return;
  }

  const tokens = arrayTokens(value);
  const key = `${owner}/TextCode@${axis}`;
  let count = 0;
  let abbreviated = false;

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (token === "g") {
      abbreviated = true;
      const repeat = tokens[index + 1];
      const delta = tokens[index + 2];

      if (
        repeat === undefined ||
        delta === undefined ||
        !/^\d+$/u.test(repeat) ||
        !numberPattern.test(delta)
      ) {
        reportClause(
          context,
          site,
          "delta-syntax",
          key,
          "11.3 表 46",
          `${axis} 中的 g 缩写缺少重复次数或偏移值`
        );
        return;
      }

      count += Number(repeat);
      index += 2;
    } else if (numberPattern.test(token)) {
      count += 1;
    } else {
      reportClause(
        context,
        site,
        "delta-syntax",
        key,
        "11.3 表 46",
        `${axis} 元素 "${token}" 不是数值`
      );
      return;
    }
  }
  if (abbreviated) {
    reportClause(
      context,
      site,
      "delta-abbreviation",
      key,
      "11.3 表 46、7.3 表 2 ST_Array",
      `${axis} 使用了 g 缩写，GB/T 33190-2016 未定义此写法`
    );
  }
  if (count > Math.max(0, length - 1)) {
    reportClause(
      context,
      site,
      "delta-count",
      key,
      "11.3 表 46",
      `${axis} 有 ${count} 个偏移值，${length} 个字符最多只有 ${Math.max(0, length - 1)} 个字间偏移`
    );
  } else if (count < length - 1) {
    // The table leaves a short queue undefined; readers disagree on the missing advances.
    reportClause(
      context,
      site,
      "delta-count-short",
      key,
      "11.3 表 46（通行做法）",
      `${axis} 只有 ${count} 个偏移值，${length} 个字符应有 ${length - 1} 个字间偏移`
    );
  }
}

/**
 * Checks one `CGTransform` against the `TextCode` that follows it.
 *
 * @param context - Clause context.
 * @param site - The transform element.
 * @param transform - The transform element.
 * @param owner - Local name of the text element.
 * @param length - Character count of the following `TextCode`.
 */
function checkTransform(
  context: ClauseContext,
  site: IssueSite,
  transform: XmlElement,
  owner: string,
  length: number
): void {
  const key = `${owner}/CGTransform`;
  const position = Number(attributeValue(transform, "CodePosition") ?? "0");
  const codeCount = Number(attributeValue(transform, "CodeCount") ?? "1");
  const glyphCount = Number(attributeValue(transform, "GlyphCount") ?? "1");

  if (codeCount < 1 || glyphCount < 1 || position < 0) {
    reportClause(
      context,
      site,
      "cgtransform-count",
      key,
      "11.4.1 表 48",
      "CodePosition 不能为负，CodeCount 与 GlyphCount 应大于或等于 1"
    );
  } else if (position + codeCount > length) {
    reportClause(
      context,
      site,
      "cgtransform-range",
      key,
      "11.4.1 表 48",
      `映射覆盖第 ${position}–${position + codeCount - 1} 个字符，但其后的 TextCode 只有 ${length} 个字符`
    );
  }

  const glyphs = childElements(transform).find(child => child.local === "Glyphs");
  const indexes = glyphs ? arrayTokens(directText(glyphs)) : [];

  if (indexes.some(token => !/^\d+$/u.test(token))) {
    reportClause(
      context,
      site,
      "cgtransform-glyphs",
      key,
      "11.4.1 表 48",
      "Glyphs 应为非负整数字形索引"
    );
  } else if (indexes.length !== glyphCount) {
    reportClause(
      context,
      site,
      "cgtransform-glyph-count",
      key,
      "11.4.1 表 48",
      `GlyphCount 为 ${glyphCount}，Glyphs 实际有 ${indexes.length} 个`
    );
  }
}

/**
 * Counts characters in `TextCode` content, decoding `\XXXX` escapes.
 *
 * @param text - Decoded XML text of the `TextCode`.
 * @returns Unicode scalar value count.
 */
function characterCount(text: string): number {
  return [...text.replace(/\\[0-9A-Fa-f]{4}/gu, "?")].length;
}

/**
 * Builds the site of a text object child.
 *
 * @param site - The text object.
 * @param child - Child element.
 * @param index - Zero-based index among same-named siblings.
 * @returns Child site.
 */
function childSite(site: IssueSite, child: XmlElement, index: number): IssueSite {
  return {
    part: site.part,
    path: `${site.path}/${child.local}[${index + 1}]`,
    element: child,
    ancestors: [...site.ancestors, site.element]
  };
}
