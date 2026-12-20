import { addSlideSmartArt } from "../diagram/create.ts";
import { addSlideChart } from "../fn/charts.ts";
import { isChartSpec } from "../../internal/chartml/index.ts";
import type { DrawStep, SlideMermaidOptions } from "./types.ts";
import { invalid, validateSource } from "./validation.ts";
import { position } from "./position.ts";
import { addFlow } from "./draw.ts";
import { addSequence } from "./sequence.ts";
import { classes } from "./classes.ts";
import { addGantt } from "./gantt.ts";
import { getSlideShapes } from "../fn/shape-slide-read.ts";
import { groupShapes } from "../fn/shape-grouping.ts";
import { entities } from "./graph/syntax.ts";
import { parseDirected } from "./graph/prepare.ts";

/** @param lines - The body of an indented Mermaid mind map. @returns Native SmartArt levels, with a single root. */
function hierarchy(lines: string[]) {
  const levels: number[] = [];
  if (!lines.length || lines.length > 512) invalid("Use 1–512 nodes in a Mermaid mindmap.");
  return lines.map(line => {
    if (line.includes("\t") || /::|[<>]/u.test(line)) invalid("Use spaces and plain Mermaid mindmap text.");
    const indent = line.length - line.trimStart().length;
    if (!levels.length || indent > levels.at(-1)!) levels.push(indent);
    else {
      while (levels.length && levels.at(-1)! > indent) levels.pop();
      if (levels.at(-1) !== indent) invalid("Match the indentation of a previous Mermaid mindmap level.");
    }
    const raw = line.trim();
    const wrapped = /^(?:[\p{L}\p{N}_-]+)?(?:\(\(([^()]+)\)\)|\(([^()]+)\)|\[([^[\]]+)\])$/u.exec(raw);
    const text = (wrapped?.[1] ?? wrapped?.[2] ?? wrapped?.[3] ?? raw).trim();
    if (!text || text.length > 512 || levels.length > 32 || (!wrapped && /[()[\]{}]/u.test(text)))
      invalid("Unsupported Mermaid mindmap label or depth.");
    return { level: levels.length, text };
  });
}

/**
 * Parses and lays out the supported Mermaid subset before the first slide mutation.
 * @param options - Source and destination bounds in CSS pixels at 96 dpi.
 * @returns An insertion that allocates shapes in the target slide, with no embedded source.
 * @throws MermaidSyntaxError when the diagram cannot be represented within these bounds.
 */
export function prepareSlideMermaid(options: SlideMermaidOptions): DrawStep {
  const { source, group, ...box } = options;
  validateSource(source, box);

  const steps: DrawStep[] = [];
  plan(steps, { ...box, source: source.replace(/\r\n?/gu, "\n") });
  return slide => {
    const before = getSlideShapes(slide).length;
    for (const draw of steps) draw(slide);
    const created = group && getSlideShapes(slide).slice(before);
    if (created && created.length > 1) groupShapes(created, { name: "Mermaid" });
  };
}

/** @param steps - Deferred native drawing operations. @param options - Validated bounds and normalized source. */
function plan(steps: DrawStep[], options: SlideMermaidOptions): void {
  const { source, ...box } = options;
  const lines = source.split(/\r?\n/u).filter(line => line.trim() && !/^\s*%%(?!\{)/u.test(line));
  const header = lines.shift()?.trim() ?? "";
  if (header === "sequenceDiagram") return addSequence(steps, box, lines);
  if (header === "gantt") return addGantt(steps, box, lines);
  if (header === "erDiagram") return addFlow(steps, box, entities(lines));
  if (header === "classDiagram") return addFlow(steps, box, classes(lines));
  if (header === "mindmap") {
    const nodes = hierarchy(lines);
    if (nodes.filter(node => node.level === 1).length !== 1) invalid("Use one Mermaid mindmap root.");
    steps.push(slide => { addSlideSmartArt(slide, { ...position(box), layout: "hierarchy", nodes }); });
    return;
  }
  const pie = /^pie(?:\s+title\s+(.+))?$/u.exec(header);
  if (pie) {
    const title = pie[1]?.trim();
    if (!lines.length || lines.length > 1000 || (title && title.length > 500)) invalid("Use a Mermaid pie title and 1–1000 values.");
    const categories: string[] = [], values: number[] = [];
    for (const line of lines) {
      const pair = /^"([^"]+)"\s*:\s*(\d+(?:\.\d+)?)$/u.exec(line.trim());
      if (!pair || !Number.isFinite(Number(pair[2])) || Number(pair[2]) <= 0)
        invalid('Use positive Mermaid pie values such as "Plan" : 20.');
      categories.push(pair[1]!);
      values.push(Number(pair[2]));
    }
    const palette = ["#82B8E5", "#54C7B5", "#F1B853", "#B9A6DF", "#EC9388", "#8DD7E3"] as const;
    const pointColors = values.map((_, index) => palette[index % palette.length]!);
    const spec = {
      kind: "pie" as const, ...(title && { title }), categories, legend: { position: "r" as const },
      dataLabels: { showCategory: true, showValue: true, showSeriesName: false, showPercent: false },
      series: [{ name: title ?? "Series", values, pointColors }]
    };
    if (!isChartSpec(spec)) invalid("Check the Mermaid pie categories and values.");
    steps.push(slide => { addSlideChart(slide, { ...position(box), spec }); });
    return;
  }
  addFlow(steps, box, parseDirected(source));
}
