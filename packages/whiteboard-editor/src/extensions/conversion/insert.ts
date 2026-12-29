import { placeDiagram, scenePoint, createItem, updateScene, validated, promptFor } from "../../plugin";
import type { Board, Item } from "../../plugin";
import { v4 as uuid } from "uuid";
import { whiteboardRecord } from "@quirekit/whiteboard";
import { chart } from "./chart";
import { flowchart } from "./flow";

/** @param board - Destination. @param source - Explicit Mermaid input. @param prior - Optional diagram being re-edited.
 * @returns A localized diagnostic on failure. */
async function rendered(board: Board, source: string, prior?: Item): Promise<string | undefined> {
  const base = board.scene,
    ownerDocument = board.owner,
    signal = board.lifetime.signal,
    pane = board.panel;
  try {
    // Load the full diagram package only for syntax beyond native editable flowcharts.
    const { renderTextDiagram, rasterizeTextDiagram } = await import("@quirekit/text-diagram/browser");
    const svg = await renderTextDiagram("mermaid", source, { ownerDocument, signal });
    const image = await rasterizeTextDiagram(svg, ownerDocument, signal);
    if (signal.aborted || board.readOnly || pane !== board.panel || base !== board.scene)
      return board.t("画布已改变，请重试", "Board changed. Try again.");
    const id = uuid(),
      k = Math.min(1, 600 / Math.max(image.width, image.height)),
      at = scenePoint(board.camera, board.midpoint);
    const item = {
      ...(prior ?? {
        ...createItem("image", at),
        width: image.width * k,
        height: image.height * k,
        x: at.x - (image.width * k) / 2,
        y: at.y - (image.height * k) / 2,
        scale: [1, 1]
      }),
      fileId: id,
      status: "saved",
      crop: null,
      customData: { quirekitMermaid: source }
    };
    const files = { ...base.files, [id]: { id, mimeType: "image/png", created: Date.now(), dataURL: image.dataUrl } };
    if (prior && typeof prior.fileId === "string" && !base.elements.some((e) => e !== prior && e.fileId === prior.fileId))
      delete files[prior.fileId];
    board.commit(validated(updateScene({ ...base, files }, [item])), [item.id]);
    if (!board.selected.has(item.id)) return board.t("图表过大", "Diagram too large");
  } catch {
    return board.t("请检查 Mermaid 语法和图表大小", "Check the Mermaid syntax and diagram size.");
  }
}

/** @param item - Possible diagram image. @returns Retained source for renderer-only syntax. */
export function mermaidSource(item: Item): string | undefined {
  return item.type === "image" && whiteboardRecord(item.customData) && typeof item.customData.quirekitMermaid === "string"
    ? item.customData.quirekitMermaid
    : undefined;
}

/** @param board - Destination workspace. @param mode - Explicit conversion. @param prior - Optional existing Mermaid image. */
export function insertData(board: Board, mode: "mermaid" | "bar" | "line" | "radar", prior?: Item): void {
  const t = board.t.bind(board);
  const example =
    mode === "mermaid"
      ? t("flowchart LR\nA[草稿] --> B{审核}\nB -->|通过| C[发布]", "flowchart LR\nA[Draft] --> B{Review}\nB -->|Yes| C[Publish]")
      : t("月份\t销量\n一月\t32\n二月\t48\n三月\t41", "Month\tSales\nJan\t32\nFeb\t48\nMar\t41");
  const title =
    mode === "mermaid"
      ? "Mermaid"
      : mode === "bar"
      ? t("柱状图", "Bar chart")
      : mode === "radar"
      ? t("雷达图", "Radar chart")
      : t("折线图", "Line chart");
  promptFor(board, title, (prior && mermaidSource(prior)) ?? example, true, (source) => {
    if (!source || source.length > 30000) return t("请输入 1 至 30000 个字符", "Enter between 1 and 30,000 characters.");
    if (prior) return rendered(board, source, prior);
    const items = mode === "mermaid" ? flowchart(source) : chart(source, mode);
    if (!items)
      return mode === "mermaid"
        ? rendered(board, source)
        : mode === "radar"
        ? t("雷达图需要 3–16 个维度，每行一个名称和数值", "Use 3–16 labelled rows of values.")
        : t("首列为名称，后面可填 1–8 列数值", "Use labels followed by 1–8 numeric columns.");
    if (!placeDiagram(board, items)) return t("图表过大", "Diagram too large");
    return;
  });
}
