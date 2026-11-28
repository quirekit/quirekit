import { describeCommand, getCommandDescription } from "@quirekit/extension-authoring";
import type { AnyCommands, CommandSpec } from "../types";
import type { QuireCommandDefinition, QuireCommandDescriptor } from "./types";

/**
 * Declares a command with an Agent-facing description. The result is still the command factory
 * Tiptap expects from `addCommands()`; the description rides on the function, so merging and
 * overriding commands by name keep each description with its implementation.
 *
 * @param definition - Description and the command factory.
 * @returns A command factory carrying the frozen description.
 */
export function defineCommand<Run extends CommandSpec>(definition: QuireCommandDefinition<Run>): Run {
  const { run, ...descriptor } = definition;
  return describeCommand(run, descriptor);
}

/**
 * @param command - Command factory from `addCommands()`.
 * @returns Its description, or undefined for a command declared without one.
 */
export function getCommandDescriptor(command: CommandSpec): QuireCommandDescriptor | undefined {
  return getCommandDescription<QuireCommandDescriptor>(command);
}

/**
 * Lists the registered commands that carry a description, keyed by command name.
 * @param editor - Editor whose resolved commands are read.
 * @returns Descriptions in command registration order.
 */
export function readCommandDescriptors(editor: { readonly extensionManager: { readonly commands: AnyCommands } }): ReadonlyMap<string, QuireCommandDescriptor> {
  const described = new Map<string, QuireCommandDescriptor>();
  for (const [name, command] of Object.entries(editor.extensionManager.commands)) {
    const descriptor = getCommandDescriptor(command);
    if (descriptor !== undefined) described.set(name, descriptor);
  }
  return described;
}
