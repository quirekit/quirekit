import { styleInk } from "../../extensions/ink";
import { local } from "../../extensions/preset";
import { createWhiteboardElement, whiteboardRecord } from "@quirekit/whiteboard";
import { modify } from "../../input/actions";
import { brushOf } from "../../model/brush";
import { paint } from "../../render/paint";
import type { Board } from "../../session";
import type { WhiteboardFormat } from "../../types";
import { node } from "../dom";

/** @param board - Brush registry. @param canvas - Component-owned swatch. @param value - Brush key. */
function sample(board:Board,canvas: HTMLCanvasElement, value: string): void {
  const brush = board.inks.has(value)?value:undefined,
    ctx = canvas.getContext("2d");
  if (!ctx || !brush) return;
  canvas.width = 88;
  canvas.height = 40;
  ctx.scale(2, 2);
  const pressure = brush === "brush" || brush === "fountain";
  const points = Array.from({ length: 33 }, (_, i) => [i, -Math.sin((i / 16) * Math.PI) * 4]);
  const item = styleInk(
    {
      ...createWhiteboardElement("sample", "freedraw"),
      x: 6,
      y: 10,
      width: 32,
      height: 8,
      points,
      pressures: points.map((_, i) => 0.05 + Math.sin((Math.PI * i) / 32) * 0.95),
      simulatePressure: false
    },
    board,brush,
    {
      color: brush === "highlighter" ? "#ffbc02" : getComputedStyle(canvas).color,
      width: brush === "pen" ? 2 : pressure ? 4 : brush === "marker" ? 6 : brush === "pencil" || brush === "inkWash" ? 3 : 8
    }
  );
  paint(ctx, [item], { inks: board.registry.addInkRenderers, });
}

/** @param board - Live workspace. @param bar - Current toolbar. @param controls - Framework controls.
 * @param drawing - Change the next brush independently of completed strokes.
 */
export function brushPicker(board: Board, bar: HTMLElement, controls: WhiteboardFormat[], drawing: boolean): void {
  const names:Record<string,string> = {
    pen: board.t("签字笔", "Pen"),
    brush: board.t("软笔", "Brush"),
    pencil: board.t("铅笔", "Pencil"),
    calligraphy: board.t("书法笔", "Calligraphy"),
    watercolor: board.t("水彩笔", "Watercolor"),
    fountain: board.t("钢笔", "Fountain pen"),
    inkWash: board.t("毛笔", "Ink brush"),
    chalk: board.t("粉笔", "Chalk"),
    crayon: board.t("蜡笔", "Crayon"),
    dry: board.t("干刷", "Dry brush"),
    flat: board.t("排刷", "Flat brush"),
    spray: board.t("喷枪", "Airbrush"),
    marker: board.t("马克笔", "Marker"),
    highlighter: board.t("荧光笔", "Highlighter")
  };
  const brushes=[...board.inks.keys()];
  for(const [key,def] of board.registry.addBrushes)names[key]=local(def.label??key,board.english);
  const favorites = drawing ? board.pen.presets.filter(p=>board.inks.has(p.brush)) : [];
  const items = [
    ...favorites.map((entry, i) => ({ label: names[entry.brush] + " · " + entry.width, value: "preset" + i })),
    ...brushes.map((value) => ({ label: names[value]!, value }))
  ];
  const chosen = new Set(board.selection.map(item=>{
    const extra=whiteboardRecord(item.customData)?item.customData.quirekitExtensionBrush:null;
    return whiteboardRecord(extra)&&typeof extra.id==="string" ? extra.id : brushOf(item);
  }));
  const active = chosen.size===1?[...chosen][0]:undefined;
  const value = drawing ? board.brush : active && board.inks.has(active) ? active : null;
  const label = board.t("笔刷", "Brush type");
  /** @param name - Chosen brush. */
  function commit(name: string | null): void {
    if (!bar.isConnected || board.readOnly || board.dragging) return;
    const preset = favorites.find((_, i) => "preset" + i === name);
    if (preset) {
      const { brush, color, width, pressure, smoothing, tilt } = preset;
      board.brush = brush;
      Object.assign(board.inks.get(brush)!, { width, color });
      Object.assign(board.pen, { pressure, smoothing, tilt });
      board.styleVersion++;
      board.refresh();
      return;
    }
    const brush = brushes.find((key) => key === name);
    if (!brush || brush === value || !bar.isConnected || board.readOnly || board.dragging) return;
    if (drawing) {
      board.brush = brush;
      board.refresh();
    } else {
      modify(board, (item) =>
        styleInk(item, board, brush, {
          width: board.inks.get(brush)!.width,
          color: String(item.strokeColor ?? board.inks.get(brush)!.color)
        })
      );
    }
  }
  if (board.options.onControls)
    controls.push({ kind: "brush", label, value, items, commit,
      sample: (canvas, name) => {
        const entry = favorites.find((_, i) => "preset" + i === name);
        if (entry) canvas.style.color = entry.color;
        sample(board,canvas, entry?.brush ?? name);
      }, width: board.english ? "174px" : "140px" });
  else {
    const select = node(board, "select");
    select.setAttribute("aria-label", label);
    for (const item of items) select.append(new Option(item.label, item.value));
    select.value = value ?? "";
    select.onchange = () => commit(select.value);
    bar.append(select);
  }
}
