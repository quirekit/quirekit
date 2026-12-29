import { whiteboardNoteTape } from "@quirekit/whiteboard";
import { v4 as uuid } from "uuid";
import { createItem, layoutText, withLabel } from "../../model/objects";
import type { Item } from "../../model/types";
import type { Design } from "../types";

/** @param angle - Strip rotation in radians. @returns A translucent strip that can also be used on its own. */
export function tape(angle: number): Item {
  return {
    ...createItem("rectangle", { x: 72, y: -10 }),
    width: 69,
    height: 22,
    angle,
    roundness: null,
    strokeColor: "transparent",
    backgroundColor: "#ede2c9",
    opacity: 82
  };
}

/** @param paper - Note body. @returns Tape sized from the paper rather than the user's zoom. */
export function noteTape(paper: Item): Item {
  return whiteboardNoteTape(paper, uuid());
}

/** @param color - Paper color. @param angle - Paper rotation. @param text - Editable caption. @returns Layers in the picnic scene's paint order. */
function note(color: string, angle: number, text: string): Item[] {
  const paper = { ...createItem("note", { x: 0, y: 0 }), width: 212, height: 150, angle, backgroundColor: color };
  const [, label] = withLabel(paper, text);
  return [paper, layoutText({ ...label, fontSize: 21, lineHeight: 1.53 }, paper), noteTape(paper)];
}

/** @param t - Current interface language. @returns Taped notes with interchangeable captions. */
export function notes(t: (zh: string, en: string) => string): Design[] {
  return [
    ["便签", "Sticky note", note("#ffed9b", -0.06, t("想法", "Idea"))],
    ["薄荷绿便签", "Mint note", note("#bfead9", 0.05, t("别忘了", "Remember"))],
    ["蜜桃橙便签", "Peach note", note("#ffcebc", 0.065, t("小提醒", "Reminder"))]
  ];
}
