import { v4 as uuid } from "uuid";
import { createItem, withLabel } from "../../model/objects";
import type { Tool } from "../../model/types";
import type { Board } from "../../session";
import type { Asset, Design } from "../types";
import { asset } from "../storage";
import { flourishes } from "./flourishes";
import { layouts } from "./layouts";
import { marks } from "./marks";
import { notes, tape } from "./notes";
import { stickers } from "./stickers";

/** @param board - Localized workspace. @returns Built-in editable groups. */
export function templates(board: Board): Asset[] {
  /** @param tool - Object family. @param name - Localized title. @param color - Fill. @param label - Default text. @returns Named item. */
  function sample(tool: Tool, name: string, color: string, label?: string): Asset {
    const shape = createItem(tool, { x: 0, y: 0 });
    shape.backgroundColor = color;
    return { ...asset(label ? withLabel(shape, label) : [shape]), name };
  }
  const t = board.t.bind(board);
  /** @param category - Visible group. @param designs - Editable originals. @param keywords - Extra search terms. @returns Independent portable groups. */
  function collection(category: string, designs: Design[], keywords = ""): Asset[] {
    return designs.map(([zh, en, items]) => {
      const group = uuid();
      return {
        ...asset(items.map(item => ({ ...item, groupIds: [group] }))),
        name: t(zh, en),
        category,
        tags: zh + " " + en + " " + keywords
      };
    });
  }
  const shapes = t("基础", "Shapes"),
    callouts = t("标注", "Callouts");
  const basics = [
    sample("rectangle", board.t("流程步骤", "Process"), "#c9e1ff", board.t("审核", "Review")),
    sample("diamond", board.t("判断", "Decision"), "#ffd9cb", board.t("通过？", "Ready?")),
    sample("ellipse", board.t("里程碑", "Milestone"), "#baf0d5", board.t("完成", "Done")),
    sample("arrow", board.t("箭头", "Arrow"), "transparent"),
    sample("frame", board.t("分组框", "Group box"), "transparent")
  ];
  return [
    ...collection(shapes, notes(t), "胶带 便利贴 tape sticky note"),
    { ...asset([tape(-0.06)]), category: shapes, name: t("胶带", "Tape"), tags: "胶带 tape" },
    ...basics.slice(0, 2).map(item => ({ ...item, category: shapes })),
    ...flourishes(callouts, t),
    ...collection(t("创作模板", "Templates"), layouts(t)),
    ...collection(t("贴纸", "Stickers"), stickers()),
    ...collection(callouts, marks(t)),
    ...basics.slice(2).map(item => ({ ...item, category: shapes }))
  ];
}
