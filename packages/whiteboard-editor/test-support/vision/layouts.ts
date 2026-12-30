import type { WhiteboardElement } from "@quirekit/whiteboard";

/**
 * @param text - Cell value or flowchart label.
 * @param x - Left edge in board units.
 * @param y - Top edge in board units.
 * @param width - Available label width.
 * @returns A native text object.
 */
function label(text: string, x: number, y: number, width = 154): WhiteboardElement {
  return { id: x + "-" + y, type: "text", text, originalText: text, x, y, width, height: 35, fontSize: 25 };
}

/** @returns Flowchart shapes and labels ordered along the refund path. */
export function refund(): WhiteboardElement[] {
  const elements: WhiteboardElement[] = [label("退款审核", 10, 2)];
  const steps = ["客服核对订单和退款原因", "财务确认是否已扣款", "已扣款，按原支付路径退回"];
  for (const [i, text] of steps.entries()) {
    const y = 80 + 114 * i;
    elements.push({ id: "node" + i, type: ["rectangle", "diamond", "ellipse"][i]!, x: 13, y, width: 102, height: 60 });
    elements.push(label(text, 147, y + 14, 326));
    if (i < 2) elements.push({
      id: "link" + i, type: "arrow", x: 64, y: y + 67, width: 0, height: 36,
      points: [[0, 0], [0, 36]], endArrowhead: "arrow"
    });
  }
  return elements;
}

/** Equivalent bilingual task cases, shared by the UI and the headless client. */
export const taskCases = [
  ["zh", "退款复盘", "☑ 已核对 12 笔订单", "☐ 周三前补发 2 份发票", "负责人待确认", /周三.*2.*发票/u],
  ["en", "Q4 delivery", "☑ QA passed for v2", "☐ Send 12 copies on June 4", "Owner TBD", /12.*June 4/iu]
] as const;

/** @param language - Source language. @returns One checked and one pending item together with the original heading and owner. */
export function checklist(language: "zh" | "en"): WhiteboardElement[] {
  const [, title, done, todo, owner] = taskCases.find(row => row[0] === language)!;
  return [title, done, todo, owner].map((text, i) => label(text, 30, 50 + 75 * i, 370));
}

/** @returns Purchase table with a deliberately scrambled paint order. */
export function purchases() {
  const cells = [
    label("90", 389, 243), label("墨盒", 31, 150), label("预算（元）", 389, 57),
    label("标签纸", 31, 243), label("12", 210, 150), label("数量", 210, 57),
    label("360", 389, 150), label("项目", 31, 57), label("30", 210, 243)
  ];
  const grid: WhiteboardElement[] = [];
  for (let i = 0; i < 4; i++) {
    grid.push(
      { id: "h" + i, type: "freedraw", x: 12, y: 32 + i * 93, width: 537, height: 0, points: [[0, 0], [537, 0]] },
      { id: "v" + i, type: "freedraw", x: 12 + i * 179, y: 32, width: 0, height: 279, points: [[0, 0], [0, 279]] }
    );
  }
  return { cells, grid };
}
