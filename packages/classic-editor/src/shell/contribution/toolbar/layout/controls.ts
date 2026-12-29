import type { ClassicRibbonLayout } from "../../../../types/contributions/ribbon-layout";

/** @param layout - Desktop order of a tab. @returns Every control it names, wherever it places it. */
export function classicRibbonControls(layout: ClassicRibbonLayout): ReadonlySet<string> {
  const names = new Set<string>(layout.omit);
  const items = [
    ...layout.row.flatMap(group => group.items.flatMap(item => typeof item !== "string" && "menu" in item
      ? item.sections.flatMap(section => section.items) : [item])),
    ...layout.more.flatMap(section => section.items)
  ];
  for (const item of items) {
    names.add(typeof item === "string" ? item : "control" in item ? item.control : "rows" in item ? item.rows : item.submenu);
  }
  return names;
}
