import { mindMapMarkerFields, mindMapMarkerGroups, type MindMapTopicDetails, type MindMapMarkerGroupDefinition } from "@quirekit/mind-map";
import { focusMindPanelField } from "../focus";
import type { MindEditorMarkerValues } from "./types";
import type { MindEditorMessageKey, MindEditorTranslate } from "../../locale/types";

/** @param values - Current topic markers. @param t - Active translator. @returns Groups including any older imported values still present. */
export function mindMarkerChoices(values: MindEditorMarkerValues, t: MindEditorTranslate) {
  /** @param words - Hyphenated identity part. @returns Its camel-cased message suffix. */
  const camel = (words: string): string => words.split(/[-_]/u).map(word => word[0]!.toUpperCase() + word.slice(1)).join("");
  const groupKeys = { tag: "markerGroupTag", priority: "markerGroupPriority", task: "markerGroupTask", flag: "markerGroupFlag",
    star: "markerGroupStar", person: "markerGroupPerson", symbol: "markerGroupSymbol" } as const;
  const tagColors: Readonly<Record<string, string>> = { "dark-purple": "purple", grey: "gray" };

  /** @param group - Marker group. @param id - Admitted marker. @returns Accessible marker name. */
  function name(group: MindMapMarkerGroupDefinition, id: string): string {
    const suffix = id.slice(id.indexOf("-") + 1);
    if (group.group === "priority") return t("priority", { value: suffix });
    if (group.group === "task") return t(`task${camel(suffix)}` as MindEditorMessageKey);
    if (group.group === "symbol") return t(`symbol${camel(id.replace(/^c_symbol_|^symbol-/u, ""))}` as MindEditorMessageKey);
    return t("markerColored", { color: t(`color${camel(tagColors[suffix] ?? suffix)}` as MindEditorMessageKey), group: t(groupKeys[group.group]) });
  }
  // Older markers read from files are listed after the offered ones while a topic still carries them, so they can be seen and cleared.
  return mindMapMarkerGroups.map(group => {
    const current = values[group.field];
    const ids = current && !group.offered.includes(current) ? [...group.offered, current] : group.offered;
    return { group, field: group.field === "flag" ? "flag" : undefined, title: t(groupKeys[group.group]), value: current ? [current] : [], items: ids.map(id => ({ value: id, label: name(group, id) })) };
  });
}

/** @param details - One selected topic, or null for a range. @returns Only the fields the picker can modify. */
export function mindMarkerValues(details: MindMapTopicDetails | null): MindEditorMarkerValues {
  return Object.fromEntries(mindMapMarkerFields.flatMap(field => details?.[field] ? [[field, details[field]]] : []));
}

/** @param count - Number of selected topics. @param t - Workspace translator. @returns Selection scope and toggle instructions. */
export function mindMarkerHint(count: number, t: MindEditorTranslate): string {
  return !count ? t("selectTopics") : count > 1 ? t("batchMarkers", { count }) : t("markersHint");
}

/** @param root - Mounted group. @returns A disposer for the pending first focus. */
export function focusMindMarker(root: HTMLElement): () => void {
  return focusMindPanelField(root, () => root.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')
    ?? root.querySelector<HTMLElement>('[role="radio"]'));
}
