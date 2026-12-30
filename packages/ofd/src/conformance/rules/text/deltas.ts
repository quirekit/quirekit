import {
  arrayTokens,
  numberPattern,
  reportClause,
  type ClauseContext,
  type IssueSite
} from "../context";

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
export function checkDeltas(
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
 * Counts characters in `TextCode` content, decoding `\XXXX` escapes.
 *
 * @param text - Decoded XML text of the `TextCode`.
 * @returns Unicode scalar value count.
 */
export function characterCount(text: string): number {
  // Restore UTF-16 code units before counting scalars. Adjacent surrogate
  // escapes are one character for DeltaX, DeltaY and CGTransform offsets.
  const decoded = text.replace(/\\([0-9A-Fa-f]{4})/gu, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16))
  );
  return [...decoded].length;
}
