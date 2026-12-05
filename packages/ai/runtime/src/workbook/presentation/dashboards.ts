import type { WorkbookDashboardComponent, WorkbookWorksheetChange, WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { boundedText } from "../view";

/** @param sheet - Dashboard from the captured workbook. @returns Component keys and edit settings, with bounded text. */
export function presentWorkbookDashboard({ id, name, dashboard }: WorkbookWorksheetIdentity) {
  const { components, ...settings } = dashboard!;
  return {
    sheetId: id, name, target: { sheetId: id, range: "A1" }, settings,
    components: components.map(component => component.kind === "text" ? { ...component, text: boundedText(component.text, 160),
      ...(component.text.length > 160 && { truncated: true }) } : component)
  };
}

/** @param card - Configured component. @param names - Visible source names. @returns Its title and binding for user review. */
function componentText(card: WorkbookDashboardComponent, names: ReadonlyMap<string, string>): string {
  const title = '"' + boundedText(card.title, 100) + '"';
  if (card.kind === "text") return "text " + title;
  const origin = card.source ? (names.get(card.source.sheetId) ?? card.source.sheetId) + "!" + card.source.range : "unbound source";
  const kind = card.kind === "metric" ? "metric" : card.chartType + " chart";
  return kind + " " + title + " from " + origin;
}

/** @param change - Candidate worksheet and dashboard delta. @param names - Source worksheet names.
 * @returns The layout and affected placements rendered in the user's review. */
export function describeWorkbookDashboard(change: WorkbookWorksheetChange, names: ReadonlyMap<string, string>): string {
  const { before, after } = change;
  const next = after!.dashboard!;
  const previous = before?.dashboard;
  const title = next.title || after!.name;
  const changed = next.components.filter((component, index) => JSON.stringify(previous?.components[index]) !== JSON.stringify(component));
  const removed = previous?.components.filter(card => !next.components.some(candidate => candidate.id === card.id)) ?? [];
  const lead = `${before ? "Update" : "Create"} dashboard "${title}" on "${after!.name}" with ${next.components.length} components.`;
  const backgroundChanged = (previous?.backgroundImage ?? null) !== (next.backgroundImage ?? null);
  const background = next.backgroundImage ? ` Background image ${next.backgroundImage}.` : " Remove background image.";
  return lead + (changed.length ? " Set " + changed.slice(0, 8).map(card => componentText(card, names)).join(", ") + "." : "")
    + (removed.length ? " Remove " + removed.slice(0, 8).map(card => componentText(card, names)).join(", ") + "." : "")
    + (next.theme ? " Theme " + next.theme + "." : "") + (backgroundChanged ? background : "");
}
