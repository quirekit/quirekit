import { styleArrow, arrowStyle, arrowPoints } from "../../model/arrows";
import { manualPath, vertices } from "../../model/connector";
import { whiteboardBindingId } from "@quirekit/whiteboard";
import { connect, stroke } from "../../model/objects";
import { updateScene } from "../../model/scene";
import type { Item } from "../../model/types";
import type { Board } from "../../session";
import type { WhiteboardFormat } from "../../types";
import { node } from "../dom";

/** @param board - Workspace. @param bar - Selection toolbar. @param controls - Native outlets. @param line - Sole selected connector. */
export function connectorOptions(board: Board, bar: HTMLElement, controls: WhiteboardFormat[], line: Item): void {
  const t = board.t.bind(board);
  const points = vertices(line);
  const styles = [
    { value: "straight", label: t("直线", "Straight") },
    { value: "arc", label: t("曲线", "Curve") },
    { value: "corner", label: t("折线", "Elbow") },
    { value: "loop", label: t("卷曲", "Loop") },
    { value: "swoop", label: t("回旋", "Swoop") }
  ];
  const heads = [
    { value: "none", label: t("无箭头", "None") },
    { value: "end", label: t("末端", "End") },
    { value: "start", label: t("起点", "Start") },
    { value: "both", label: t("双向", "Both") }
  ];
  /** @param label - Field name. @param value - Current path attribute. @param items - Choices. @param edit - Single history action. */
  function field(label: string, value: string, items: typeof styles, edit: (kind: string) => Item): void {
    const target = node(board, "span", "qk-board-slot qk-board-connector");
    target.style.setProperty("--board-note-width", board.english ? "104px" : "82px");
    /** @param next - Validated property. */
    function commit(next: string | null): void {
      if (!bar.isConnected || !next || next === value || !items.some(e => e.value === next) || !board.selection.includes(line)) return;
      board.commit(updateScene(board.scene, [edit(next)]));
    }
    if (board.options.onControls) controls.push({ kind: "select", items, value, label, width: board.english ? "104px" : "82px", commit });
    else {
      const select = node(board, "select");
      select.setAttribute("aria-label", label);
      for (const item of items) select.append(new Option(item.label, item.value));
      select.value = value;
      select.onchange = () => commit(select.value);
      target.append(select);
    }
    if (!board.options.onControls) bar.append(target);
  }
  field(
    t("连线路径", "Connector path"),
    line.elbowed ? "corner" : arrowStyle(line) ?? (points.length === 2 ? "straight" : line.roundness ? "arc" : "corner"),
    styles,
    style => {
      const first = points[0]!,
        last = points.at(-1)!;
      const item = { ...manualPath(line), roundness: null, elbowed: style === "corner" };
      if (style === "corner") {
        const elements=board.scene.elements;
        return connect(stroke(item,[first,last]),elements.find(e=>e.id===whiteboardBindingId(line.startBinding)),
          elements.find(e=>e.id===whiteboardBindingId(line.endBinding)),elements);
      }
      const preset = style === "loop" || style === "swoop" || style === "arc" ? style : "straight";
      return stroke(styleArrow(item, preset), arrowPoints(preset, first, last));
    }
  );
  field(
    t("线型", "Line style"),
    String(line.strokeStyle ?? "solid"),
    [
      { value: "solid", label: t("实线", "Solid") },
      { value: "dashed", label: t("虚线", "Dashed") },
      { value: "dotted", label: t("点线", "Dotted") }
    ],
    strokeStyle => ({ ...line, strokeStyle })
  );
  field(
    t("箭头位置", "Arrowheads"),
    line.startArrowhead ? (line.endArrowhead ? "both" : "start") : line.endArrowhead ? "end" : "none",
    heads,
    kind => ({
      ...line,
      type: kind === "none" ? "line" : "arrow",
      startArrowhead: kind === "both" || kind === "start" ? line.startArrowhead ?? "arrow" : null,
      endArrowhead: kind === "both" || kind === "end" ? line.endArrowhead ?? "arrow" : null
    })
  );
}
