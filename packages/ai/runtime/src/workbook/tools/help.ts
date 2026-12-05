import type { WorkbookCommandInfo } from "@quirekit/workbook";
import { Type, type TObject, type TSchema } from "typebox";
import type { QuireDocumentTool } from "../../document-tools";
import { workbookQueries, workbookSplitTaskPreviewQuery, workbookTaskQueryNames } from "./query-schema";
import { workbookTaskCommands } from "../tasks/scope";
import type { QuireAiWorkbookTask } from "../tasks/types";
import type { QuireAiWorkbookPort } from "../types";

const parameters = Type.Object({ names: Type.Array(Type.String({ minLength: 1, maxLength: 120 }), { minItems: 1, maxItems: 20 }) }, { additionalProperties: false });

/**
 * @param workbook - Session providing actual mounted command metadata.
 * @param task - Optional fixed data workflow restricting the help catalog.
 * @returns The shared document_help endpoint for workbook capabilities.
 */
export function createWorkbookHelpTool(workbook: QuireAiWorkbookPort, task?: QuireAiWorkbookTask): QuireDocumentTool<typeof parameters> {
  const example = task?.kind === "analysis" ? "aggregate" : task?.kind === "split" ? "splitTextToColumns"
    : task?.kind === "wrap" ? "insertCellLineBreaks" : "setCells";
  return {
    name: "document_help", label: "Workbook Command Reference", effect: "read",
    description: `Look up a query or edit command before calling it, for example {"names":["${example}"]}. Returns its purpose, accepted target, exact parameters and effect.`,
    parameters,
    async execute({ names }) {
      const commands = workbook.isEditable() ? workbookTaskCommands(workbook, task) : [];
      const queries = new Map<string, { description: string; params: TSchema }>(Object.entries(workbookQueries));
      if (task) for (const name of queries.keys()) {
        if (task.kind === "wrap" ? name !== "readRange" : !workbookTaskQueryNames.has(name)) queries.delete(name);
      }
      if (task?.kind === "split") queries.set("previewDataCleanup", workbookSplitTaskPreviewQuery);
      if (!workbook.inspectCandidate || !workbook.isEditable()) queries.delete("evaluateEdit");
      if (!workbook.traceFormula) queries.delete("traceFormula");
      if (!workbook.previewDataCleanup) queries.delete("previewDataCleanup");
      if (!workbook.previewTableAssembly) queries.delete("previewTableAssembly");
      if (!workbook.dataValidations) queries.delete("dataValidations");
      if (!workbook.worksheetOutline) queries.delete("outlineGroups");
      if (!workbook.checkboxRanges) queries.delete("checkboxRanges");
      if (!workbook.commentThreads) queries.delete("cellComments");
      if (!workbook.conditionalFormats) queries.delete("conditionalFormats");
      if (!workbook.duplicateFrequencies) queries.delete("duplicateFrequencies");
      if (!workbook.mergedRanges) queries.delete("mergedRanges");
      const entries = [...new Set(names)].flatMap(name => {
        const query = queries.get(name);
        const commandsByName = commands.filter(command => command.name === name);
        return [
          ...(query ? [{ name, effect: "read", target: "range", ...query }] : []),
          ...commandsByName.map(presentCommand)
        ];
      });
      const value = {
        entries,
        unknown: [...new Set(names)].filter(name => !entries.some(entry => entry.name === name))
      };
      return { value, summary: JSON.stringify(value) };
    }
  };
}

/** @param command - Installed workbook command. @returns Help schema with only model-authored parameters. */
function presentCommand(command: WorkbookCommandInfo) {
  const params = omitWorkbookImageAssets(command.params);
  return { ...command, params, effect: "write" };
}

/** @param schema - Native workbook command schema. @returns Its model-facing schema without host-only image bytes. */
function omitWorkbookImageAssets(schema: TSchema): TSchema {
  if ("anyOf" in schema && Array.isArray(schema.anyOf)) return { ...schema, anyOf: schema.anyOf.map(omitWorkbookImageAssets) };
  const object = schema as Partial<TObject>;
  if (object.type !== "object" || !object.properties || !Object.hasOwn(object.properties, "imageAssets")) return schema;
  const properties = { ...object.properties };
  delete properties.imageAssets;
  return { ...schema, properties };
}
