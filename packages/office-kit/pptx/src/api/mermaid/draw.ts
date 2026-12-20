import { addSlideShape } from "../fn/shape-authoring.ts";
import { setShapeAlignment, setShapeTextFormat } from "../fn/shape-text.ts";
import { setShapeFill, setShapeStroke } from "../fn/shape-fill-stroke.ts";
import { drawRoute } from "./graph/draw.ts";
import { setShapeRunFormat } from "../fn/shape-paragraph.ts";
import type { SlideShapeData } from "../_internal-symbols.ts";
import { position } from "./position.ts";
import type { Box, DrawStep, Flow, Placement } from "./types.ts";
import { invalid } from "./validation.ts";
import { layout } from "./layout.ts";

/** @param node - Class and its members in layout coordinates. @returns A font size for each paragraph. */
function memberSizes(node: Placement) {
  const rows = node.label.split("\n");
  const sizes = rows.map((row, i) => {
    const width = Array.from(row).reduce((n, c) => n + (c.codePointAt(0)! > 255 ? 1 : 0.57), 0);
    return Math.floor(Math.min(i ? 13 : 17, (node.width - 24) * 0.73 / width, (node.height - 12) * 0.53 / rows.length));
  });
  if (sizes.some(n => n < 8)) invalid("Increase the Mermaid class bounds or reduce its members.");
  return sizes;
}

/** @param steps - Ordered native drawing operations. @param params - Layout area in CSS pixels. @param flow - Parsed graph. */
export function addFlow(steps: DrawStep[], params: Box, flow: Flow): void {
  const { nodes, routes } = layout(flow, params);
  const metrics = new Map<string, number[]>();
  if (flow.classes) for (const node of nodes.values()) metrics.set(node.id, memberSizes(node));

  // Resolve ports only after the slide has allocated real shape ids for every node.
  steps.push(slide => {
    const shapes = new Map<string, SlideShapeData>();
    for (const node of nodes.values()) {
      const decision = node.preset === "diamond";
      const shape = addSlideShape(slide, {
        ...position(node), preset: node.preset, name: "Mermaid " + node.id, text: node.label, textAnchor: "ctr"
      });
      if (flow.classes) {
        setShapeFill(shape, "#F2F6FC");
        setShapeStroke(shape, { color: "#7D9DC7", widthEmu: 14288 });
        setShapeAlignment(shape, "center");
        const sizes = metrics.get(node.id)!;
        // Member text belongs to the class shape so moving it in PowerPoint also moves its connectors.
        for (const [i, size] of sizes.entries())
          setShapeRunFormat(shape, i, 0, { color: i ? "#345071" : "#163A68", size, bold: i === 0 });
        shapes.set(node.id, shape);
        continue;
      }
      setShapeFill(shape, decision ? "#FFF3D6" : "#E8F0FF");
      setShapeStroke(shape, { color: decision ? "#B27716" : "#3B65B3", widthEmu: 14288 });
      setShapeAlignment(shape, "center");
      const size = Math.min(20, node.height * 0.34, (node.width * (decision ? 0.36 : 0.66) - 18) / node.label.length);
      setShapeTextFormat(shape, { color: "#162E50", size: Math.max(8, Math.floor(size)), bold: true });
      shapes.set(node.id, shape);
    }

    for (const edge of routes) drawRoute(slide, edge, shapes);
  });
}
