import { flowShapeGroups } from "../shapes";
import type { FlowPaletteState } from "./types";

/** @returns Initial folded groups as defined by the shape catalog. */
export function createFlowPalette(): FlowPaletteState {
  return { query: "", folded: flowShapeGroups.filter(group => group.folded).map(group => group.label), matchesFolded: [] };
}

/** @param state - Current browsing preferences. @param query - Updated search field.
 * @returns New results start expanded without changing ordinary browsing. */
export function queryFlowPalette(state: FlowPaletteState, query: string): FlowPaletteState {
  return query === state.query ? state : { ...state, query, matchesFolded: [] };
}

/** @param state - Catalog session. @returns Fold state belonging to the active search or browsing mode. */
function field(state: FlowPaletteState) {
  return state.query.trim() ? "matchesFolded" : "folded";
}

/** @param state - Catalog session. @param label - Stable untranslated group key. @returns Whether to show matching shapes. */
export function flowGroupOpen(state: FlowPaletteState, label: string): boolean {
  return !state[field(state)].includes(label);
}

/** @param state - Catalog session. @param label - Untranslated group key. @param open - Whether the group is expanded.
 * @returns Only the current mode's fold state changes. */
export function toggleFlowGroup(state: FlowPaletteState, label: string, open: boolean): FlowPaletteState {
  if (flowGroupOpen(state, label) === open) return state;
  const key = field(state), values = state[key];
  return { ...state, [key]: open ? values.filter(item => item !== label) : [...values, label] };
}
