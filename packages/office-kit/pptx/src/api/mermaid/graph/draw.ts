import type { SlideData, SlideShapeData } from "../../_internal-symbols.ts";
import { addSlideLine, addSlideTextBox } from "../../fn/shape-authoring.ts";
import { setShapeAlignment, setShapeTextFormat } from "../../fn/shape-text.ts";
import { setShapeNoFill, setShapeStrokeArrow, setShapeStrokeDash } from "../../fn/shape-fill-stroke.ts";
import { emu } from "../../units.ts";
import { position } from "../position.ts";
import type { DiagramPoint, DiagramRoute } from "../types.ts";

/** @param point - Slide coordinates in pixels. @returns A single rounded EMU endpoint. */
function coordinates(point: DiagramPoint) {
  return { x: emu(Math.round(point.x * 9525)), y: emu(Math.round(point.y * 9525)) };
}

/** @param slide - Destination slide. @param edge - Routed edge and optional caption.
 * @param shapes - Live handles from the current insertion only. */
export function drawRoute(slide: SlideData, edge: DiagramRoute, shapes: Map<string, SlideShapeData>): void {
  // Each bend is an editable native segment. Only the first and last endpoints attach to nodes.
  const name = "Mermaid " + edge.from + " to " + edge.to;
  for (let index = 1; index < edge.points.length; index++) {
    const first = index === 1, last = index === edge.points.length - 1;
    const line = addSlideLine(slide, {
      name: first ? name : name + " " + index, color: "#456387", widthEmu: 19050,
      from: { ...coordinates(edge.points[index - 1]!), ...(first && { shape: shapes.get(edge.from)!, site: edge.start }) },
      to: { ...coordinates(edge.points[index]!), ...(last && { shape: shapes.get(edge.to)!, site: edge.endSite }) }
    });
    if (edge.dashed) setShapeStrokeDash(line, "dash");
    if (edge.marker && (edge.end === "head" ? first : last)) setShapeStrokeArrow(line, edge.end!, { type: edge.marker });
    if (edge.arrow && last) setShapeStrokeArrow(line, "tail", { type: "triangle" });
  }
  if (!edge.caption) return;
  const label = addSlideTextBox(slide, { ...position(edge.caption), text: edge.label });
  setShapeNoFill(label);
  setShapeTextFormat(label, { size: 12, color: "#344865" });
  setShapeAlignment(label, "center");
}
