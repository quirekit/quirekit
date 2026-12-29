import type { FlowNavigation } from "./types";

/** @param current - Open panels. @param action - Viewport toolbar command. @returns Toggled panels or undefined for a non-panel action. */
export function toggleFlowNavigation(current: FlowNavigation, action: string): FlowNavigation | undefined {
  if (action === "view-search") return { ...current, search: !current.search };
  if (action === "view-overview") return { ...current, overview: !current.overview };
  return undefined;
}
