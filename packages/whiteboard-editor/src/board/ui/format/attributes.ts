import type { Board } from "../../session";
import type { Item } from "../../model/types";
import { layoutText } from "../../model/objects";

/** @param board - Translations. @param items - Active selection or preset. @param group - Native property row factory. */
export function attributes(
  board: Board,
  items: Item[],
  group: (key: string, label: string, options: Record<string, string>, read: (item: Item) => string, subset?: Item[]) => void
): void {
  const t = board.t.bind(board);
  const labels = items.filter((item) => item.type === "text");
  const lines = items.filter((item) => item.type === "line" || item.type === "arrow");
  if (labels.length) {
    group(
      "fontFamily",
      t("字体", "Font"),
      {
        1: t("手写", "Handwriting"),
        2: t("无衬线", "Sans serif"),
        3: t("等宽", "Monospace"),
        4: t("楷体", "Kai"),
        5: "Excalifont",
        6: "Nunito",
        7: "Lilita One",
        8: "Comic Shanns",
        9: "Liberation Sans",
        10: "Assistant"
      },
      (item) => String(item.fontFamily ?? 2),
      labels
    );
    group(
      "textAlign",
      t("水平对齐", "Horizontal alignment"),
      { left: t("左对齐", "Left"), center: t("居中", "Center"), right: t("右对齐", "Right") },
      (item) => String(item.textAlign ?? "left"),
      labels
    );
    if (labels.every((e) => e.containerId) && !lines.length)
      group(
        "verticalAlign",
        t("垂直对齐", "Vertical alignment"),
        { top: t("顶部", "Top"), middle: t("居中", "Middle"), bottom: t("底部", "Bottom") },
        (item) => String(item.verticalAlign ?? "middle"),
        labels
      );
  }
  if (lines.length) {
    const marks = {
      none: t("无", "None"),
      arrow: t("箭头", "Arrow"),
      bar: t("短线", "Bar"),
      dot: t("圆点", "Dot"),
      triangle: t("三角", "Triangle"),
      triangle_outline: t("空心三角", "Open triangle"),
      circle: t("圆形", "Circle"),
      circle_outline: t("空心圆", "Open circle"),
      diamond: t("菱形", "Diamond"),
      diamond_outline: t("空心菱形", "Open diamond"),
      crowfoot_one: t("一", "One"),
      crowfoot_many: t("多", "Many"),
      crowfoot_one_or_many: t("一或多", "One or many"),
      crowfoot_zero_or_one: t("零或一", "Zero or one"),
      crowfoot_zero_or_many: t("零或多", "Zero or many")
    };
    group("startArrowhead", t("起点样式", "Start marker"), marks, (item) => String(item.startArrowhead ?? "none"), lines);
    group("endArrowhead", t("终点样式", "End marker"), marks, (item) => String(item.endArrowhead ?? "none"), lines);
  }
}

/** @param item - Member of the selection. @param key - Scope-specific field. @param value - Validated choice. @returns Styled item or undefined for a generic property. */
export function attribute(item: Item, key: string, value: string): Item | undefined {
  if (key.endsWith("Arrowhead")) {
    if (item.type !== "arrow" && item.type !== "line") return item;
    return { ...item, [key]: value === "none" ? null : value, type: value === "none" ? item.type : "arrow" };
  }
  if (["fontFamily", "textAlign", "verticalAlign"].includes(key)) {
    if (item.type !== "text") return item;
    const next = { ...item, [key]: key === "fontFamily" ? Number(value) : value };
    return item.containerId ? next : layoutText(next);
  }
  if (key === "opacity") return { ...item, opacity: Number(value) };
}
