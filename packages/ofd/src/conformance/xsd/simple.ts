import type { XsdBuiltin, XsdSimpleType } from "./types";

const ncNameStart = String.raw`\p{L}_`;
const ncNameRest = String.raw`\p{L}\p{N}._\-·̀-ͯ‿-⁀`;
const ncName = new RegExp(`^[${ncNameStart}][${ncNameRest}]*$`, "u");
const doublePattern = /^(?:[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|-?INF|NaN)$/u;
const timezone = String.raw`(?:Z|[+-](?:0\d|1[0-3]):[0-5]\d|[+-]14:00)?`;
const datePart = String.raw`-?\d{4,}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])`;
const datePattern = new RegExp(`^${datePart}${timezone}$`, "u");

const dateTimePattern = new RegExp(
  `^${datePart}T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?|24:00:00(?:\\.0+)?)${timezone}$`,
  "u"
);

/**
 * Checks a lexical value against a flattened simple type.
 *
 * Whitespace is collapsed for every built-in except `xs:string`, as the XSD
 * whiteSpace facet requires; enumerations compare the normalized value.
 *
 * @param type - Simple type to enforce.
 * @param raw - Attribute value or element text as written.
 * @returns Chinese explanation of the failure, or undefined when the value is valid.
 */
export function checkSimpleValue(type: XsdSimpleType, raw: string): string | undefined {
  const value = type.builtin === "string" ? raw : raw.replace(/[\t\n\r ]+/gu, " ").trim();
  const lexical = checkBuiltin(type.builtin, value);

  if (lexical) {
    return lexical;
  }
  if (type.enumerations && !type.enumerations.includes(value)) {
    return `取值 "${value}" 不在 ${type.name} 的枚举 {${type.enumerations.join(", ")}} 中`;
  }
  return undefined;
}

/**
 * Checks a whitespace-normalized value against one built-in datatype.
 *
 * @param builtin - Built-in datatype.
 * @param value - Normalized value.
 * @returns Chinese explanation of the failure, or undefined when the value is valid.
 */
function checkBuiltin(builtin: XsdBuiltin, value: string): string | undefined {
  switch (builtin) {
    case "string":
    case "anyURI":
      return undefined;
    case "boolean":
      return /^(?:true|false|1|0)$/u.test(value) ? undefined : `"${value}" 不是 xs:boolean`;
    case "double":
      return doublePattern.test(value) ? undefined : `"${value}" 不是 xs:double`;
    case "int":
      return integerIn(value, -2147483648n, 2147483647n) ? undefined : `"${value}" 不是 xs:int`;
    case "unsignedInt":
      return integerIn(value, 0n, 4294967295n) ? undefined : `"${value}" 不是 xs:unsignedInt`;
    case "ID":
    case "IDREF":
      return ncName.test(value) ? undefined : `"${value}" 不是 NCName，不能作为 xs:${builtin}`;
    case "date":
      return datePattern.test(value) ? undefined : `"${value}" 不是 xs:date（应为 YYYY-MM-DD）`;
    case "dateTime":
      return dateTimePattern.test(value)
        ? undefined
        : `"${value}" 不是 xs:dateTime（应为 YYYY-MM-DDThh:mm:ss）`;
    case "base64Binary": {
      const compact = value.replace(/\s+/gu, "");
      return /^[A-Za-z0-9+/]*={0,2}$/u.test(compact) && compact.length % 4 === 0
        ? undefined
        : "不是 xs:base64Binary";
    }
  }
}

/**
 * Tests whether a value is a decimal integer literal within inclusive bounds.
 *
 * @param value - Normalized lexical value.
 * @param min - Inclusive lower bound.
 * @param max - Inclusive upper bound.
 * @returns Whether the value is an integer literal in range.
 */
function integerIn(value: string, min: bigint, max: bigint): boolean {
  if (!/^[+-]?\d+$/u.test(value)) {
    return false;
  }
  const parsed = BigInt(value.startsWith("+") ? value.slice(1) : value);
  return parsed >= min && parsed <= max;
}
