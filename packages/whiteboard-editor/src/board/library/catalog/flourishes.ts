import { arrowPoints, styleArrow } from "../../model/arrows";
import { createItem, stroke } from "../../model/objects";
import type { Item } from "../../model/types";
import { asset } from "../storage";
import type { Asset } from "../types";

/** @param category - Callouts in the current locale. @param t - Interface language. @returns Editable paths from the picnic board in their original directions. */
export function flourishes(category: string, t: (zh: string, en: string) => string): Asset[] {
  const origin = { x: 0, y: 0 };
  /** @param style - Reusable curve. @param color - Original ink. @returns Single arrow with no artificial group. */
  function arrow(style: "loop" | "swoop", color: string): Item {
    const line = styleArrow(createItem("arrow", origin), style);
    return stroke({ ...line, strokeColor: color, strokeWidth: 3 }, arrowPoints(style, origin));
  }
  const ink = stroke(
    { ...createItem("freedraw", origin), strokeColor: "#1b805e", strokeWidth: 2.8 },
    [
      [0, 0],
      [30, -16],
      [45, -13],
      [34, -1],
      [9, -1],
      [20, -19],
      [35, -27]
    ].map(([x, y]) => ({ x: x!, y: y! }))
  );
  const tags = "卷卷 绕圈 卷曲 手绘 标注 野餐 loop doodle curly picnic ";
  return [
    {
      ...asset([arrow("loop", "#436ca6")]),
      category,
      name: t("卷曲箭头", "Loop arrow"),
      tags: tags + "卷卷的箭头 曲线箭头 蓝色 箭头 loop arrow blue"
    },
    {
      ...asset([arrow("swoop", "#d97049")]),
      category,
      name: t("回旋箭头", "Swoop arrow"),
      tags: tags + "卷卷的箭头 曲线箭头 橙色 箭头 swoop arrow orange"
    },
    { ...asset([ink]), category, name: t("手绘圈线", "Loop flourish"), tags: tags + "绿色 圈线 flourish green" }
  ];
}
