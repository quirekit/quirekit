import { Type } from "typebox";
import { v4 as uuidv4 } from "uuid";
import { defineWorkbookCommand } from "../../commands/definition";
import { dashboardIdSchema, maximumWorkbookDashboardComponents, workbookDashboardComponentDraftSchema, workbookDashboardSettingsSchema } from "./schema";

const scope = { target: "range", category: "Dashboards", requires: ["worksheet-edit"] } as const;
const componentId = Type.String({ description: "Existing dashboard component ID returned by document_read." });
const seriesHelp = "For column, bar, line and pie cards, omit measures[].plot. The chartType chooses the shape for all series. Use plot only to assign different shapes or axes in a combination chart.";

/** Dashboard authoring is shared by the workbook editor and command catalog. */
export const workbookDashboardCommands = {
  createDashboard: defineWorkbookCommand({
    ...scope, description: "Add a dashboard worksheet after the target sheet. Bind each chart or metric to an ordinary worksheet ID and an A1 range with headers. Pass initial components here to create the layout and data links in one revision. Charts may group identical categories, count rows or aggregate one or more fields. " + seriesHelp,
    params: Type.Object({ ...workbookDashboardSettingsSchema.properties,
      name: Type.String({ minLength: 1, maxLength: 31 }),
      newSheetId: Type.Optional(dashboardIdSchema),
      components: Type.Optional(Type.Array(workbookDashboardComponentDraftSchema, { maxItems: maximumWorkbookDashboardComponents }))
    }, { additionalProperties: false }),
    /** @param context - Live command draft. @param input - Dashboard name, style and initial components. */
    run({ editWorksheet }, { name, newSheetId, components = [], ...settings }) {
      editWorksheet({ kind: "insert", name, newSheetId, dashboard: { ...settings,
        components: components.map(component => ({ ...component, id: uuidv4() })) } });
    }
  }),
  updateDashboard: defineWorkbookCommand({
    ...scope, description: "Set the title, title visibility, palette, solid background color or background image on the target dashboard. Omitted fields keep their values. Set background to null to use the palette color, and backgroundImage to null to remove the image.",
    params: workbookDashboardSettingsSchema,
    /** @param context - Live command draft. @param value - Settings to apply. */
    run({ editWorksheet }, value) { editWorksheet({ kind: "dashboard", edit: { kind: "settings", value } }); }
  }),
  setDashboardComponent: defineWorkbookCommand({
    ...scope, description: "Add a component to the target dashboard or replace it by component ID. Use a chart, metric or text configuration. Metric and chart sources reference an ordinary worksheet and an A1 range with headers. Specify width and height to resize the tile. Updating preserves the component ID and order. " + seriesHelp,
    params: Type.Object({ id: Type.Optional(componentId), component: workbookDashboardComponentDraftSchema }, { additionalProperties: false }),
    /** @param context - Live command draft. @param input - The component identity and complete settings. */
    run({ editWorksheet }, { id, component }) { editWorksheet({ kind: "dashboard", edit: { kind: "put", id, value: component } }); }
  }),
  moveDashboardComponent: defineWorkbookCommand({
    ...scope, description: "Move a dashboard component to the given final one-based position in its board's layout.",
    params: Type.Object({ id: componentId, position: Type.Integer({ minimum: 1 }) }, { additionalProperties: false }),
    /** @param context - Live command draft. @param input - Component and destination. */
    run({ editWorksheet }, input) { editWorksheet({ kind: "dashboard", edit: { kind: "move", ...input } }); }
  }),
  removeDashboardComponent: defineWorkbookCommand({
    ...scope, description: "Remove a chart, metric or text component from its dashboard without editing the source data.",
    params: Type.Object({ id: componentId }, { additionalProperties: false }),
    /** @param context - Live command draft. @param input - Component identity. */
    run({ editWorksheet }, input) { editWorksheet({ kind: "dashboard", edit: { kind: "delete", ...input } }); }
  })
};
