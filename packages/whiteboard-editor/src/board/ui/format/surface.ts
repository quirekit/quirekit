import { attributes, attribute } from "./attributes";
import { createWhiteboardElement } from "@quirekit/whiteboard";
import { fileCard } from "../../files/reference";
import { applyStyle as modify, targets } from "../../model/styles";
import { sticky } from "../../model/objects";
import type { Item } from "../../model/types";
import { paint } from "../../render/paint";
import type { Board } from "../../session";
import type { WhiteboardFormat, WhiteboardStyleGroup } from "../../types";
import { node } from "../dom";

/** @param item - Original native object. @param key - Shared property. @param value - Chosen preset.
 * @returns A copy with only this property edited, retaining arbitrary imported attributes.
 */
function restyle(item: Item, key: string, value: string): Item {
  const custom=attribute(item,key,value);
  if(custom)return custom;
  if (item.containerId) return item;
  if (key === "roundness") return { ...item, roundness: value === "round" ? { type: item.type === "diamond" ? 2 : 3 } : null };
  if (key === "fillStyle") {
    if (value === "none") return { ...item, backgroundColor: "transparent" };
    const color = item.backgroundColor;
    return { ...item, fillStyle: value, backgroundColor: !color || color === "transparent" ? "#93b9f7" : color };
  }
  return { ...item, [key]: key === "strokeStyle" ? value : Number(value) };
}

/** @param canvas - Component-owned sample. @param key - Style family. @param value - Native value. */
function sample(canvas: HTMLCanvasElement, key: string, value: string): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = 80;
  canvas.height = 40;
  ctx.scale(2, 2);
  const line = key === "strokeStyle" || key === "roughness";
  const color = getComputedStyle(canvas).color;
  const item = restyle(
    {
      ...createWhiteboardElement("sample", line ? "line" : "rectangle"),
      strokeColor: color,
      backgroundColor: key === "fillStyle" ? color : "transparent",
      x: 4,
      y: line ? 10 : 2,
      width: 32,
      height: line ? 0 : 16,
      strokeWidth: line ? 2 : 1,
      ...(line
        ? {
            points: [
              [0, 0],
              [32, 0]
            ]
          }
        : {})
    },
    key,
    value
  );
  paint(ctx, [item], {});
  if (value === "none") {
    ctx.strokeStyle = "#e15151";
    ctx.beginPath();
    ctx.moveTo(4, 18);
    ctx.lineTo(36, 2);
    ctx.stroke();
  }
}

/** @param board - Workspace. @param bar - Current trigger host. @param controls - Framework controls. */
export function surfacePicker(board: Board, bar: HTMLElement, controls: WhiteboardFormat[]): void {
  const items=targets(board);
  const roots = items.filter((e) => !e.containerId);
  const shapes = ["ellipse", "rectangle", "diamond"];
  if (!roots.length || roots.some(e=>fileCard(e))) return;
  const graphic=roots.every(e=>!sticky(e)&&[...shapes,"arrow","line"].includes(e.type));
  const t = board.t.bind(board);
  const groups: WhiteboardStyleGroup[] = [];
  const scene = board.scene;
  /** @param key - Stored field. @param label - Accessible name. @param options - Ordered choices. @param read - Display value. @param subset - Applicable selection members. */
  function group(key: string, label: string, options: Record<string, string>, read: (item: Item) => string, subset=roots): void {
    const values = new Set(subset.map(read));
    const value = values.size === 1 ? [...values][0]! : null;
    const items = Object.entries(options).map(([value, label]) => ({ value, label }));
    groups.push({
      key,
      label,
      value,
      items,
      sample: (canvas, choice) => sample(canvas, key, choice),
      commit: (choice) => {
        if (
          !choice ||
          choice === value ||
          !(key==="opacity" ? /^(100|[1-9]?\d)$/.test(choice) : items.some((e) => e.value === choice)) ||
          board.readOnly ||
          board.dragging ||
          board.scene !== scene ||
          !bar.isConnected
        )
          return;
        bar.dataset.retain = "";
        try {
          modify(board, (item) => restyle(item, key, choice));
        } finally {
          delete bar.dataset.retain;
        }
      }
    });
  }
  if (graphic && items.some(item=>item.type==="text")) {
    group("strokeWidth",t("线宽","Stroke width"),
      Object.fromEntries(Array.from({length:24},(_,index)=>[index+1,String(index+1)])),
      item=>String(item.strokeWidth ?? 2));
  }
  attributes(board,items,group);
  if (graphic && roots.every((item) => shapes.includes(item.type)))
    group(
      "fillStyle",
      t("填充样式", "Fill style"),
      {
        none: t("无填充", "None"),
        solid: t("纯色", "Solid"),
        hachure: t("斜线", "Hachure"),
        "cross-hatch": t("交叉线", "Cross-hatch"),
        zigzag: t("锯齿", "Zigzag")
      },
      (item) => (!item.backgroundColor || item.backgroundColor === "transparent" ? "none" : String(item.fillStyle ?? "solid"))
    );
  // A single connector already exposes its line pattern beside routing and arrowheads.
  if (graphic && (roots.length !== 1 || shapes.includes(roots[0]!.type)))
    group(
      "strokeStyle",
      t("线型", "Stroke style"),
      {
        solid: t("实线", "Solid line"),
        dashed: t("虚线", "Dashed"),
        dotted: t("点线", "Dotted")
      },
      (item) => String(item.strokeStyle ?? "solid")
    );
  if(graphic) group(
    "roughness",
    t("手绘风格", "Roughness"),
    {
      0: t("规整", "Precise"),
      1: t("手绘", "Sketch"),
      2: t("粗犷", "Rough")
    },
    (item) => String(item.roughness ?? 0)
  );
  if (graphic && roots.every((item) => item.type === "rectangle" || item.type === "diamond"))
    group(
      "roundness",
      t("边角", "Corners"),
      {
        sharp: t("尖角", "Sharp"),
        round: t("圆角", "Rounded")
      },
      (item) => (item.roundness ? "round" : "sharp")
    );
  group("opacity", t("不透明度", "Opacity"), { 25: "25%", 50: "50%", 75: "75%", 100: "100%" }, (item) => String(item.opacity ?? 100));
  const label = roots.every(item=>item.type==="text")?board.t("文字样式","Text style"):board.t("图形样式", "Shape style");
  if (board.options.onControls)
    controls.push({
      kind: "surface",
      label,
      groups,
      compact: () => board.root.clientWidth < 720 || board.root.clientHeight < 510
    });
  else {
    const select = node(board, "select");
    select.setAttribute("aria-label", label);
    select.append(new Option(label, ""));
    for (const row of groups) {
      const choices = node(board, "optgroup");
      choices.label = row.label;
      for (const item of row.key==="opacity" ? Array.from({length:101},(_,i)=>({value:String(i),label:i+"%"})) : row.items) choices.append(new Option(item.label, row.key + "/" + item.value));
      select.append(choices);
    }
    select.onchange = () => {
      const [key, value] = select.value.split("/");
      groups.find((row) => row.key === key)?.commit(value ?? null);
    };
    bar.append(select);
  }
}
