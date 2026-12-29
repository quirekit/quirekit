import { convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { LibraryItem } from "@excalidraw/excalidraw/types";

/**
 * @param english - Use the active language when creating new labels. Inserted text remains document content.
 * @returns Editable native templates created only while browsing the local library.
 */
export function templates(english: boolean): LibraryItem[] {
  const shape = { x: 0, y: 0, roughness: 1, strokeWidth: 2, fillStyle: "solid" as const };
  const label = { fontFamily: 2 as const, fontSize: 20, strokeColor: "#1e293b" };
  const items: [string, string, Parameters<typeof convertToExcalidrawElements>[0]][] = [
    ["note", english ? "Sticky note" : "便签", [
      { ...shape, type: "rectangle", width: 176, height: 144, backgroundColor: "#fff3bf", strokeColor: "#e0ac39",
        label: { ...label, text: english ? "Idea" : "想法" } }
    ]],
    ["step", english ? "Process" : "流程步骤", [
      { ...shape, type: "rectangle", width: 190, height: 86, backgroundColor: "#dbeafe", strokeColor: "#4179b9",
        roundness: { type: 3 }, label: { ...label, text: english ? "Review" : "审核" } }
    ]],
    ["decision", english ? "Decision" : "判断", [
      { ...shape, type: "diamond", width: 200, height: 144, backgroundColor: "#ffead5", strokeColor: "#c46a30",
        label: { ...label, text: english ? "Ready?" : "通过？" } }
    ]],
    ["goal", english ? "Milestone" : "里程碑", [
      { ...shape, type: "ellipse", width: 165, height: 100, backgroundColor: "#d1fae5", strokeColor: "#298267",
        label: { ...label, text: english ? "Done" : "完成" } }
    ]],
    ["arrow", english ? "Arrow" : "箭头", [
      { ...shape, type: "arrow", points: [[0, 0], [100, -60], [200, 0]], strokeWidth: 4, strokeColor: "#3762a2", roundness: { type: 2 } }
    ]],
    ["frame", english ? "Group box" : "分区框", [
      { ...shape, type: "rectangle", width: 340, height: 206, strokeColor: "#708399", strokeStyle: "dashed", roundness: { type: 3 } }
    ]]
  ];
  return items.map(([id, name, source]) => ({
    id, name, status: "unpublished", created: 0, elements: convertToExcalidrawElements(source)
  }));
}
