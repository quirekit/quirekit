import type { MindMapMarkerField, MindMapMarkerGroupDefinition, MindMapTopicDetails } from "./types";

/** @param group - Group identity. @param field - Content field. @param offered - Offered markers. @param older - Admitted, not offered. @returns Frozen group. */
function group(group: MindMapMarkerGroupDefinition["group"], field: MindMapMarkerField, offered: readonly string[], older: readonly string[] = []): MindMapMarkerGroupDefinition {
  return Object.freeze({ group, field, offered: Object.freeze([...offered]), admitted: Object.freeze([...offered, ...older]) });
}
const colors = ["red", "orange", "yellow", "green", "blue", "purple", "gray"], darker = ["dark-blue", "dark-green", "dark-gray"];

/**
 * Marker groups in XMind's marker panel order. Offered markers match that panel; the older ones are
 * still read from files and written back, but no longer offered.
 */
export const mindMapMarkerGroups: readonly MindMapMarkerGroupDefinition[] = Object.freeze([
  group("tag", "tag", ["red", "orange", "yellow", "green", "blue", "dark-purple", "grey"].map(color => `tag-${color}`), ["tag-dark-blue"]),
  group("priority", "marker", [1, 2, 3, 4, 5, 6, 7].map(level => `priority-${level}`), ["priority-8", "priority-9"]),
  group("task", "task", ["start", "oct", "3oct", "half", "5oct", "7oct", "done"].map(step => `task-${step}`), ["task-quarter", "task-3quar", "task-pause"]),
  group("flag", "flag", colors.map(color => `flag-${color}`), darker.map(color => `flag-${color}`)),
  group("star", "star", colors.map(color => `star-${color}`), darker.map(color => `star-${color}`)),
  group("person", "person", colors.map(color => `people-${color}`), darker.map(color => `people-${color}`)),
  group("symbol", "symbol", ["c_symbol_heart", "c_symbol_like", "c_symbol_dislike", "symbol-pin", "symbol-idea", "symbol-lightning", "c_symbol_hourglass",
    "c_symbol_telephone", "c_symbol_pen", "c_symbol_music", "symbol-entertainment", "symbol-100", "c_symbol_flight", "symbol-run", "symbol-exclam", "symbol-question"]),
]);

/** Content fields holding markers, in panel order. */
export const mindMapMarkerFields: readonly MindMapMarkerField[] = Object.freeze(mindMapMarkerGroups.map(item => item.field));

/** @param id - XMind marker identity. @returns The admitting group, or undefined for markers QuireKit does not hold. */
export function mindMapMarkerGroupOf(id: unknown): MindMapMarkerGroupDefinition | undefined {
  return typeof id === "string" ? mindMapMarkerGroups.find(item => item.admitted.includes(id)) : undefined;
}

/** @param details - Topic content. @returns Its markers in panel order. */
export function mindMapTopicMarkers(details: MindMapTopicDetails | undefined): readonly string[] {
  return mindMapMarkerFields.flatMap(field => details?.[field] === undefined ? [] : [details[field]!]);
}
