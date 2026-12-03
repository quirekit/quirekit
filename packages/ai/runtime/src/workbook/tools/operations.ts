import { WorkbookError, workbookTransactionCommandLimit, type WorkbookCommandInfo, type WorkbookCommitOptions, type WorkbookEdit } from "@quirekit/workbook";
import { Type, type Static } from "typebox";
import { Check } from "typebox/value";
import { QuireDocumentSdkError } from "../../document-sdk/error";
import { describeQuireSchemaMismatch } from "../../document-sdk/validation";
import { resolveWorkbookTarget, workbookTargetSchema } from "../target";
import type { QuireAiWorkbookPort, WorkbookAiRequest } from "../types";

/** Commands shared by the calculated candidate and the actual edit tools. */
export const workbookOperationsSchema = Type.Array(Type.Object({
  op: Type.String({ minLength: 1, maxLength: 120, description: "Name of a described workbook command." }),
  target: Type.Union([
    Type.Literal("workbook", { description: "The current workbook, for commands with workbook scope." }),
    workbookTargetSchema
  ]),
  params: Type.Object({}, { additionalProperties: true, description: "Validated command parameters. Read document_help for its schema." })
}, { additionalProperties: false }), { minItems: 1, maxItems: workbookTransactionCommandLimit });

/** @param commands - Native command descriptions for the current workbook.
 * @param operations - Model-authored commands to check before changing a draft. */
export function checkWorkbookCommandParameters(commands: readonly WorkbookCommandInfo[], operations: Static<typeof workbookOperationsSchema>): void {
  const catalog = new Map(commands.map(command => [command.name, command]));
  for (const { op, target, params } of operations) {
    const command = catalog.get(op);
    if (!command) throw new QuireDocumentSdkError("command-unavailable", `Workbook command ${JSON.stringify(op)} is unavailable. Choose a command from document_edit.`);
    if (target === "workbook" && command.target !== "workbook") {
      throw new QuireDocumentSdkError("invalid-input", `Command ${op} requires a worksheet range. Use a sheetId and an A1 range or a reference from document_read.`);
    }
    const schema = command.params;
    if (Check(schema, params)) continue;
    const example = "examples" in schema && Array.isArray(schema.examples) ? JSON.stringify(schema.examples[0]) : undefined;
    const hint = example && example.length <= 512 ? ` Example params: ${example}.` : "";
    throw new QuireDocumentSdkError("invalid-input", `Invalid parameters for ${op}: ${describeQuireSchemaMismatch(schema, params)}.`
      + `${hint} Call document_help with ${JSON.stringify({ names: [op] })} for the exact parameters.`);
  }
}

/** @param request - Captured revision and references.
 * @param operations - Model-authored command parameters.
 * @returns The same native commands for inspection or submission. */
export function resolveWorkbookOperations(request: WorkbookAiRequest, operations: Static<typeof workbookOperationsSchema>): WorkbookEdit["commands"] {
  return operations.map(({ op, target, params }) => {
    if (Object.hasOwn(params, "imageAssets")) {
      throw new WorkbookError("invalid-input", "Add new local images using the workbook editor. Reuse an existing image by its resource ID.");
    }
    return { name: op, target: target === "workbook" ? target : resolveWorkbookTarget(request, target), params };
  });
}

/** @param workbook - Native transaction authority. @param catalog - Current command descriptions.
 * @param edit - Checked batch. @param caller - Live read and write authorization.
 * @returns A private transaction when a later command consumes recalculated values. */
export function beginWorkbookCalculatedBatch(workbook: QuireAiWorkbookPort, catalog: readonly WorkbookCommandInfo[], edit: WorkbookEdit,
  caller: WorkbookCommitOptions) {
  if (!workbook.beginStagedEdit || edit.commands.length < 2) return undefined;
  const readers = new Set(catalog.filter(command => command.readsCalculatedValues).map(command => command.name));
  if (!edit.commands.slice(1).some(command => readers.has(command.name))) return undefined;
  return workbook.beginStagedEdit({ operationId: edit.operationId, baseRevision: edit.baseRevision }, caller);
}

/** @param operations - Model-authored commands. @returns The comment bodies authored by this task. */
export function workbookAuthoredComments(operations: Static<typeof workbookOperationsSchema>): string[] {
  return operations.flatMap(({ op, params }) =>
    (op === "addCellComment" || op === "replyToCellComment" || op === "editCellComment") && "text" in params && typeof params.text === "string"
      ? [params.text.replace(/\r\n?/gu, "\n")] : []);
}
