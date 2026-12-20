import { prepareWorkbookEdit, type WorkbookCommandInfo } from "@quirekit/workbook";
import { Type } from "typebox";
import type { QuireDocumentTool } from "../../document-tools";
import type { createWorkbookStagedRequests } from "../staging";
import { scopeWorkbookTaskWrites, workbookTaskCommands } from "../tasks/scope";
import type { QuireAiWorkbookTask } from "../tasks/types";
import { requireCurrentWorkbook, rethrowWorkbookError } from "../target";
import type { QuireAiWorkbookPort, QuireAiWorkbookSdkOptions, WorkbookAiRequest } from "../types";
import { beginWorkbookCalculatedBatch, resolveWorkbookOperations, workbookAuthoredComments, workbookOperationsSchema } from "./operations";
import type { createWorkbookEditPublisher } from "./publish";

const parameters = Type.Object({
  operations: workbookOperationsSchema
}, { additionalProperties: false });

/**
 * Builds document_edit from the workbook's own command registry.
 * @param workbook - Transaction authority.
 * @param requestFor - Captured selection and revision lookup.
 * @param publish - Shared review and publication path.
 * @param stages - Optional staged workbook request handler.
 * @param task - Optional host-owned write scope.
 * @param authorize - Live host approval to read or edit this workbook.
 * @returns The model-facing workbook write tool.
 */
export function createWorkbookEditTool(
  workbook: QuireAiWorkbookPort,
  requestFor: (id: string | undefined) => WorkbookAiRequest,
  publish: ReturnType<typeof createWorkbookEditPublisher>,
  stages?: ReturnType<typeof createWorkbookStagedRequests>, task?: QuireAiWorkbookTask, authorize?: QuireAiWorkbookSdkOptions["authorizeRead"]
): QuireDocumentTool<typeof parameters> {
  const commands = workbookTaskCommands(workbook, task);
  return {
    name: "document_edit", label: "Edit Workbook", effect: "write",
    description: [
      task?.kind === "fill" ? "Propose checked literal values for blank cells inside the accepted destination. All results wait for one approval."
        : task?.kind === "split" ? 'Use one splitTextToColumns operation with the accepted source as target and params {"previewRef":"reference from previewDataCleanup"}. The host applies the reviewed split to the accepted output and asks for approval.'
        : task?.kind === "formula" ? "Propose only Excel formulas inside the accepted destination. Use setCells for an exact formula and fillFormula for a translated range. The application calculates the proposal and waits for approval."
        : task?.kind === "wrap" ? "Propose line breaks with insertCellLineBreaks, targeting one literal text cell per operation inside the accepted selection. All proposals wait for one approval."
        : task?.kind === "analysis" ? "Propose a result using an available analysis command. Use the accepted data range as the target. Charts and new analysis worksheets wait for one approval."
        : stages
        ? "Add a batch of workbook commands to the current draft. After its reply, document_read can query recalculated cells and new sheets. The host publishes the entire draft after the turn and the required user approval."
        : "Apply one ordered batch of workbook commands per request. All operations are validated and published together. The reply describes the actual commit.",
      'Each operation has op, target and params. For range commands use {"sheetId":"worksheet-id","range":"A1:B4"} or {"ref":"the-returned-ref"} from document_read. Call document_help for the exact target scope and params.',
      commands.some(({ name }) => name === "reconcileTables")
        ? "Use one reconcileTables operation to create both the reconciliation result and its ledger detail with formulas and source links. To reuse a saved rule, use the earlier report's sheetId as params.ruleSheetId, the current primary range as target, and the current ledger range as params.ledger." : "",
      commands.some(({ name }) => name === "setWorksheetFilterFollow")
        ? 'To include data beyond blank rows while keeping existing filter criteria and hidden rows, use setWorksheetFilterFollow with params {"followUsedRows":true}. Use the worksheet directory\'s current autoFilter.range as the target range. setWorksheetFilter replaces all criteria.' : "",
      describeWholeWorkbookWrites(commands),
      commands.some(({ name }) => name === "moveCells")
        ? 'For moveCells, target is the same-size destination. Use params {"sourceSheetId":"source-sheet-id","source":"A1:B2"} for the original cells. Fully selected comments follow the cells.' : "",
      task?.kind === "fill" ? "Use setCells with {value} for one cell or a cells matrix for consecutive blank cells. Consult document_help for the exact schema."
        : task?.kind === "formula" ? "Use setCells with params.formula for a single cell. For exact parameters consult document_help." : describeSingleCellWrites(commands),
      describeWorkbookCommandCatalog(commands)
    ].filter(Boolean).join("\n"),
    parameters,
    async execute({ operations }, context) {
      const request = requestFor(context.requestId);
      requireCurrentWorkbook(workbook, request);
      let candidateId: string | undefined;
      try {
        if (stages) return await stages.append(request, operations, context);
        const catalog = workbookTaskCommands(workbook, task);
        const commands = scopeWorkbookTaskWrites(workbook, task, resolveWorkbookOperations(request, operations, catalog), request);
        const edit = { operationId: context.callId, baseRevision: request.revision, commands };
        const caller = { signal: context.signal, authorize };
        const staged = task?.kind === "formula"
          ? workbook.beginStagedEdit!({ operationId: edit.operationId, baseRevision: edit.baseRevision }, caller)
          : beginWorkbookCalculatedBatch(workbook, catalog, edit, caller);
        let candidate, validationWarning;
        if (staged) {
          try {
            await staged.append(commands);
            ({ candidate, validationWarning } = staged.prepare());
          } finally { staged.discard(); }
        } else ({ candidate, validationWarning } = await prepareWorkbookEdit(workbook, edit, caller));
        candidateId = candidate.id;
        return await publish(candidate, request, new Set(workbookAuthoredComments(operations)), context, validationWarning);
      } catch (error) {
        rethrowWorkbookError(error);
      } finally {
        if (candidateId !== undefined) workbook.cancel(candidateId);
      }
    }
  };
}

/** @param commands - Installed command descriptions. @returns Whole-workbook target guidance and parameter examples. */
function describeWholeWorkbookWrites(commands: readonly WorkbookCommandInfo[]): string {
  return commands.filter(command => command.target === "workbook").map(({ name, params, description }) => {
    const examples = "examples" in params && Array.isArray(params.examples) ? params.examples : [];
    const target = `Use the literal target "workbook" for ${name}.`;
    if (examples.length === 0) return target;
    const operations = examples.map(example => JSON.stringify({ op: name, target: "workbook", params: example }));
    const options = operations.length === 1 ? "Use the requested options in params." : description;
    return `${target} ${options} For example, ${operations.join(" or ")}.`;
  }).join("\n");
}

/** @param commands - Installed command descriptions. @returns Examples of the single-cell write forms exposed by this workbook. */
function describeSingleCellWrites(commands: readonly WorkbookCommandInfo[]): string {
  const schema = commands.find(command => command.name === "setCells")?.params;
  if (!schema || !("examples" in schema) || !Array.isArray(schema.examples)) return "";
  const examples = schema.examples.filter(example => example !== null && typeof example === "object"
    && Object.keys(example).length === 1 && ("value" in example || "formula" in example)).map(example => JSON.stringify(example));
  if (!examples.length) return "";
  return `For a one-cell target, use op setCells with params ${examples.join(" or ")}. Use params.formula when the workbook should calculate an expression. params.value stores a literal, including strings starting with "=". To sum the dynamic range from B2 write {"formula":"=SUM(B2#)"} and read the draft result. Write amounts and quantities as JSON numbers without unit suffixes. Write identifiers with leading zeros as strings.`;
}

/** @param commands - Described commands installed for the workbook. @returns Available names grouped by their declared category. */
function describeWorkbookCommandCatalog(commands: readonly WorkbookCommandInfo[]): string {
  const categories = new Map<string, string[]>();
  for (const { name, category = "Workbook" } of commands) {
    const group = categories.get(category) ?? [];
    group.push(name);
    categories.set(category, group);
  }
  return [...categories].map(([category, names]) => `${category}: ${names.join(", ")}`).join("\n");
}
