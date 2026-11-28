import type { CommandFactory } from "./types";

const descriptorKey = Symbol.for("quirekit.command.descriptor");

/**
 * Attaches facts to a fresh factory while preserving arguments, return type and receiver.
 * @param run - The original command factory.
 * @param descriptor - Engine-typed command description.
 * @returns Factory whose description follows it through command overrides.
 */
export function describeCommand<Run extends CommandFactory>(run: Run, descriptor: object): Run {
  const command = function (this: unknown, ...args: Parameters<Run>) { return run.apply(this, args); } as Run;
  Object.defineProperty(command, descriptorKey, { value: Object.freeze({ ...descriptor }), enumerable: false });
  return command;
}

/**
 * Reads attached facts without interpreting engine targets or granting execution permission.
 * @param command - Actual installed factory.
 * @returns Its description, if explicitly supplied by its author.
 */
export function getCommandDescription<Description extends object>(command: CommandFactory): Description | undefined {
  return (command as unknown as Record<symbol, Description | undefined>)[descriptorKey];
}
