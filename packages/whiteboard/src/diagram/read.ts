import type { WhiteboardScene } from "../types";
import { whiteboardRecord } from "../validation";
import { whiteboardNoteTapes, whiteboardWindowNote } from "./notes";
import type { DiagramElement, WhiteboardDiagramItem } from "./types";

/**
 * @param scene - A validated page, or a book whose first page is being edited.
 * @returns Editable identities and display properties without image bytes, addresses or private metadata.
 */
export function whiteboardDiagramItems(scene: WhiteboardScene): readonly WhiteboardDiagramItem[] {
  const visible = scene.elements.filter((element) => !element.isDeleted) as DiagramElement[];
  const tapes = whiteboardNoteTapes(visible);
  const strips = new Set(tapes.values());
  const labels = new Map(
    visible.filter((element) => element.type === "text" && element.containerId).map((element) => [element.containerId, element])
  );
  return visible
    .filter((element) => !strips.has(element) && (element.type !== "text" || !element.containerId))
    .map((element) => {
      const caption = element.type === "text" ? element : labels.get(element.id);
      const label = caption?.originalText ?? caption?.text;
      const properties: Record<string, string | number | boolean | null> = { type: element.type };
      const kind = whiteboardRecord(element.customData) ? element.customData.quirekitKind : undefined;
      if (kind === "file" || kind === "note") properties.kind = kind;
      if (kind === "note") properties.noteStyle = whiteboardWindowNote(element) ? "window" : tapes.has(element.id) ? "tape" : "plain";
      if (element.locked || caption?.locked || tapes.get(element.id)?.locked) properties.locked = true;
      if (typeof caption?.fontSize === "number") properties.fontSize = caption.fontSize;
      if (typeof element.frameId === "string") properties.frameId = element.frameId;
      for (const [key, value] of [
        ["fill", element.backgroundColor],
        ["color", caption?.strokeColor ?? element.strokeColor]
      ] as const)
        if (typeof value === "string" && /^#[0-9a-f]{6}$/iu.test(value)) properties[key] = value;
      for (const key of ["x", "y", "width", "height", "angle"]) {
        const value = element[key];
        if (typeof value === "number" && (key !== "angle" || value !== 0)) properties[key] = value;
      }
      if (element.type === "arrow")
        for (const [key, binding] of [
          ["from", element.startBinding],
          ["to", element.endBinding]
        ] as const) {
          if (whiteboardRecord(binding) && typeof binding.elementId === "string") properties[key] = binding.elementId;
        }
      return { id: String(element.id), ...(typeof label === "string" ? { label } : {}), properties };
    });
}
