import type { Tool } from "../model/types";

export const tools: [Tool, string, string, string, string][] = [
  ["selection", "选择", "Select", "mousePointer2", "V"],
  ["multi", "框选与多选", "Box and multi-select", "boardMultiSelect", "M"],
  ["lasso", "套索", "Lasso", "boardLasso", "Q"],
  ["hand", "平移", "Hand", "hand", "H"],
  ["note", "便签", "Sticky note", "boardStickyNote", "N"],
  ["text", "文字", "Text", "type", "T"],
  ["freedraw", "画笔", "Pen", "inkPen", "P"],
  ["laser", "激光笔", "Laser pointer", "boardLaser", "K"],
  ["eraser", "橡皮擦", "Eraser", "eraser", "E"],
  ["rectangle", "矩形", "Rectangle", "square", "R"],
  ["ellipse", "椭圆", "Ellipse", "circle", "O"],
  ["diamond", "菱形", "Diamond", "diamond", "D"],
  ["arrow", "箭头", "Arrow", "arrowUpRight", "A"],
  ["line", "直线", "Line", "minus", "L"],
  ["frame", "分组框", "Frame", "scan", "F"],
  ["image", "插入图片", "Insert image", "image", "I"],
  ["embeddable", "嵌入网页", "Embed website", "globe", "W"]
];
