import type { OFDPathCommand } from "../../model/types";
import { OFDSourceError } from "../../preservation/error";
import { sourceNumber } from "../../preservation/model/matrix";

/**
 * Reads OFD abbreviated geometry into the writer's existing neutral path contract.
 * @param data - Original AbbreviatedData.
 * @returns Immutable move, line, curve, arc and close operations.
 */
export function readScenePath(data: string): readonly OFDPathCommand[] {
  const pattern = /[A-Za-z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/gu;
  const tokens = data.match(pattern) ?? [];

  if (data.replace(pattern, "").replace(/[\s,]/gu, "")) {
    throw new OFDSourceError("路径包含无法解释的数据。");
  }

  const result: OFDPathCommand[] = [];
  const lengths: Record<string, number> = { M: 2, S: 2, L: 2, Q: 4, B: 6, A: 7, C: 0 };

  for (let index = 0; index < tokens.length; ) {
    // Some producers close subpaths with the SVG `Z`; it means the standard `C`.
    const written = tokens[index++]!;
    const operation = written === "Z" || written === "z" ? "C" : written;
    const length = lengths[operation];

    if (length === undefined || result.length > 100_000) {
      throw new OFDSourceError(`暂不支持路径指令 ${operation}。`);
    }

    const values = tokens.slice(index, index + length).map(sourceNumber);

    if (values.length !== length) {
      throw new OFDSourceError("路径坐标不完整。");
    }

    index += length;
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0] = values;

    switch (operation) {
      case "M":
      case "S":
        result.push({ type: "move", x: a, y: b });
        break;
      case "L":
        result.push({ type: "line", x: a, y: b });
        break;
      case "Q":
        result.push({ type: "quadratic", controlX: a, controlY: b, x: c, y: d });
        break;
      case "B":
        result.push({
          type: "cubic",
          control1X: a,
          control1Y: b,
          control2X: c,
          control2Y: d,
          x: e,
          y: f
        });
        break;
      case "A": {
        if (a < 0 || b < 0 || ![0, 1].includes(d) || ![0, 1].includes(e)) {
          throw new OFDSourceError("圆弧参数无效。");
        }
        result.push({
          type: "arc",
          radiusX: a,
          radiusY: b,
          rotation: c,
          largeArc: d === 1,
          sweep: e === 1,
          x: f,
          y: g
        });
        break;
      }
      case "C":
        result.push({ type: "close" });
        break;
    }
  }
  return Object.freeze(result.map(command => Object.freeze(command)));
}
