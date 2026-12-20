import { expect, it } from "vitest";
import { layout } from "../src/api/mermaid/layout.ts";
import { parseFlow } from "../src/api/mermaid/parse.ts";
import { entities } from "../src/api/mermaid/graph/syntax.ts";

const bounds = { x: 45, y: 80, width: 1100, height: 560 };

it.each(["TB", "LR", "BT", "RL"])("routes a return and a skip around intervening nodes in %s", direction => {
  const flow = parseFlow("flowchart " + direction + "; A --> B --> C --> D; A -->|skip| C; D -->|return| A");
  const { nodes, routes } = layout(flow, bounds);
  expect(routes.map(edge => edge.points.length)).toEqual([2, 2, 2, 6, 6]);
  for (const route of routes.slice(3)) {
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!;
      expect(a.x === b.x || a.y === b.y).toBe(true);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0);
      for (const node of nodes.values()) {
        const intersects = Math.max(a.x, b.x) > node.x && Math.min(a.x, b.x) < node.x + node.width &&
          Math.max(a.y, b.y) > node.y && Math.min(a.y, b.y) < node.y + node.height;
        expect(intersects).toBe(false);
      }
      expect(b.x).toBeGreaterThanOrEqual(bounds.x);
      expect(b.x).toBeLessThanOrEqual(bounds.x + bounds.width);
      expect(b.y).toBeGreaterThanOrEqual(bounds.y);
      expect(b.y).toBeLessThanOrEqual(bounds.y + bounds.height);
    }
  }
});

it("retains the two ends of every ER relationship, including optional and identifying roles", () => {
  const { edges } = entities(["A |o--|{ B : has", "B }|..o| C : uses", "C }o--|| D : includes"]);
  expect(edges.map(edge => [edge.label, edge.dashed])).toEqual([
    ["0..1  has  1..*", false], ["1..*  uses  0..1", true], ["0..*  includes  1", false]
  ]);
});
