import { describeCommand } from "@quirekit/extension-authoring";
import type { Static, TSchema } from "typebox";
import type { WorkbookCommand, WorkbookCommandContext, WorkbookCommandDefinition, WorkbookWholeCommand,
  WorkbookWholeCommandContext, WorkbookWholeCommandDefinition } from "./types";

/**
 * Attaches the same kind of description Classic attaches to its command factories.
 * @param definition - Spreadsheet implementation and parameter metadata.
 * @returns A command registered by name on the workbook.
 */
export function defineWorkbookCommand<Params extends TSchema>(definition: WorkbookCommandDefinition<Params>): WorkbookCommand {
  const { run, ...descriptor } = definition;
  return describeCommand(
    (context: WorkbookCommandContext, options: unknown) => run(context, options as Static<Params>),
    descriptor
  );
}

/** @param definition - Whole-workbook implementation and parameter metadata. @returns A command with no worksheet selection requirement. */
export function defineWorkbookWholeCommand<Params extends TSchema>(definition: WorkbookWholeCommandDefinition<Params>): WorkbookWholeCommand {
  const { run, ...descriptor } = definition;
  return describeCommand((context: WorkbookWholeCommandContext, options: unknown) => run(context, options as Static<Params>), descriptor);
}
