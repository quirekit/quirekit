import { arrayTokens, numberPattern, reportClause, type ClauseContext } from "./context";

/** Array attributes whose tokens are colour channels, which may be written as `#hex`. */
const colourArrays = new Set(["Value", "CV"]);

/** Array attributes the text rules check, because they carry their own syntax. */
const textArrays = new Set(["DeltaX", "DeltaY", "Glyphs"]);

/**
 * Checks the lexical forms of the basic data types defined in 7.3, table 2.
 *
 * `ST_Box` must hold four numbers with positive width and height, `ST_Pos`
 * two numbers, `ST_ID` a non-zero identifier, and `ST_Array` numeric elements;
 * a transformation matrix (`CTM`) must hold exactly six numbers (8.1.5).
 *
 * @param context - Clause context.
 */
export function checkBasicTypes(context: ClauseContext): void {
  for (const value of context.values) {
    const site = value;
    const tokens = arrayTokens(value.value);
    if (value.type === "ST_Box") {
      if (tokens.length !== 4 || !tokens.every(token => numberPattern.test(token))) {
        reportClause(
          context,
          site,
          "box-syntax",
          value.context,
          "7.3 表 2 ST_Box",
          `"${value.value}" 不是“x y 宽 高”四个数`
        );
      } else if (Number(tokens[2]) <= 0 || Number(tokens[3]) <= 0) {
        reportClause(
          context,
          site,
          "box-size",
          value.context,
          "7.3 表 2 ST_Box",
          `"${value.value}" 的宽和高应大于 0`
        );
      }
    } else if (value.type === "ST_Pos") {
      if (tokens.length !== 2 || !tokens.every(token => numberPattern.test(token))) {
        reportClause(
          context,
          site,
          "pos-syntax",
          value.context,
          "7.3 表 2 ST_Pos",
          `"${value.value}" 不是“x y”两个数`
        );
      }
    } else if (
      value.type === "ST_ID" &&
      value.attribute === "ID" &&
      Number(value.value.trim()) === 0
    ) {
      reportClause(
        context,
        site,
        "id-zero",
        value.context,
        "7.3 表 2 ST_ID",
        "标识 0 表示无效标识，不能用于声明对象"
      );
    } else if (value.type === "ST_Array") {
      checkArray(context, value, tokens);
    }
  }
}

/**
 * Checks one `ST_Array` value outside the text-positioning attributes.
 *
 * @param context - Clause context.
 * @param value - Typed array value.
 * @param tokens - Array elements.
 */
function checkArray(
  context: ClauseContext,
  value: ClauseContext["values"][number],
  tokens: readonly string[]
): void {
  const name = value.attribute ?? value.element.local;
  if (textArrays.has(name)) {
    return;
  }

  const colour = colourArrays.has(name);
  const bad = tokens.find(
    token => !(numberPattern.test(token) || (colour && /^#[0-9A-Fa-f]+$/u.test(token)))
  );

  if (bad !== undefined) {
    reportClause(
      context,
      value,
      "array-element",
      value.context,
      "7.3 表 2 ST_Array",
      `数组元素 "${bad}" 不是数值`
    );
  }
  if (name === "CTM" && tokens.length !== 6) {
    reportClause(
      context,
      value,
      "ctm-length",
      value.context,
      "8.1.5 变换矩阵",
      `变换矩阵应为 6 个数，实际 ${tokens.length} 个`
    );
  }
}
