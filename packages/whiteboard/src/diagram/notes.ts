import { whiteboardRecord } from "../validation";
import { baseElement } from "./elements";
import type { DiagramElement } from "./types";

/** @param paper - Native rectangle. @returns True for a sticky note with window chrome. */
export function whiteboardWindowNote(paper: DiagramElement): boolean {
  return whiteboardRecord(paper.customData) && paper.customData.quirekitKind === "note" && paper.customData.noteStyle === "window";
}

/** @param paper - Note body. @param id - Independent identity, retained on resize. @returns The paper's grouped decoration in scene units. */
export function whiteboardNoteTape(paper: DiagramElement, id: string): DiagramElement {
  return {
    ...baseElement(id, "rectangle"),
    groupIds: paper.groupIds ?? [],
    frameId: paper.frameId ?? null,
    x: paper.x + (paper.width * 72) / 212,
    y: paper.y - paper.height / 15,
    width: (paper.width * 69) / 212,
    height: (paper.height * 22) / 150,
    angle: Number(paper.angle ?? 0) - 0.06,
    strokeColor: "transparent",
    backgroundColor: "#ede2c9",
    opacity: 82,
    customData: { quirekitKind: "noteTape" }
  };
}

/**
 * Index only unambiguous decorations. A bigger user group may contain several notes or loose strips.
 * @param items - Visible elements in any stack order.
 * @returns At most one strip per paper, including legacy unmarked picnic notes.
 */
export function whiteboardNoteTapes(items: Iterable<DiagramElement>): Map<string, DiagramElement> {
  const papers = new Map<string, DiagramElement | null>(),
    strips = new Map<string, DiagramElement | null>();
  for (const item of items) {
    if (item.isDeleted || item.type !== "rectangle" || !Array.isArray(item.groupIds)) continue;
    const group = item.groupIds[0];
    if (typeof group !== "string") continue;
    const kind = whiteboardRecord(item.customData) ? item.customData.quirekitKind : undefined;
    if (kind === "note") papers.set(group, papers.has(group) ? null : item);
    else if (
      kind === "noteTape" ||
      (!kind && item.backgroundColor === "#ede2c9" && item.opacity === 82 && item.strokeColor === "transparent")
    )
      strips.set(group, strips.has(group) ? null : item);
  }
  const result = new Map<string, DiagramElement>();
  for (const [group, paper] of papers) {
    const strip = strips.get(group);
    if (!paper || !strip) continue;
    if (
      !strip.customData &&
      (Math.abs(strip.width / paper.width - 69 / 212) > 0.04 || Math.abs(strip.height / paper.height - 22 / 150) > 0.04)
    )
      continue;
    result.set(paper.id, strip);
  }
  return result;
}
