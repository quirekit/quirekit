import type { FlowchartGeometryField } from "@quirekit/flowchart";

export const flowGeometryFields: readonly { key: FlowchartGeometryField; label: string; min: number; max: number }[] = [
  { key: "width", label: "宽度", min: 20, max: 10000 }, { key: "height", label: "高度", min: 20, max: 10000 },
  { key: "x", label: "X 坐标", min: -1e6, max: 1e6 }, { key: "y", label: "Y 坐标", min: -1e6, max: 1e6 },
  { key: "rotation", label: "旋转角度", min: 0, max: 359.999999 },
];

export const flowTextChoices = {
  textAlign: [["left", "左对齐"], ["center", "居中"], ["right", "右对齐"]],
  verticalAlign: [["top", "顶端"], ["middle", "中部"], ["bottom", "底端"]],
  bold: [["normal", "常规"], ["bold", "加粗"]],
} as const;
