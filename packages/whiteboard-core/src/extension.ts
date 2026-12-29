import { field, describeCommand, type CommandDescriptor, type DefinitionLayer } from "@quirekit/extension-authoring";
import type { Brushes, Command, Commands, Config, Definition, State, Tasks } from "./types";

/** @param layer - Immutable extension declaration. @returns Configurable reusable definition, never an installation. */
function define<O, S, C extends Commands, T extends Tasks, B extends Brushes>(
  layer: DefinitionLayer
): Definition<O, S, C, T, B> {
  const name = field(layer, "name");
  if (typeof name !== "string" || !name.trim()) throw new Error("missing extension name");
  return Object.freeze({
    name,
    layer,
    configure: (options: Partial<O>) => define<O, S, C, T, B>({ parent: layer, config: {}, options }),
    extend: (config: Partial<Config<O, S, C, T, B>>) => define<O, S, C, T, B>({ parent: layer, config: { ...config } })
  }) as Definition<O, S, C, T, B>;
}

/** @param config - Declaration shared by any number of workspaces. @returns Typed extension. */
function create<
  O extends object = {},
  S extends object = {},
  C extends Commands = {},
  T extends Tasks = {},
  B extends Brushes = {}
>(config: Config<O, S, C, T, B>) {
  return define<O, S, C, T, B>({ config: { ...config } });
}

export const Extension = { create };

/** @param description - Descriptive facts, not execution authority. @returns Command with metadata. */
export function defineCommand<C extends Command>(
  description: CommandDescriptor<State, "page" | "selection"> & { run: C }
): C {
  const { run, ...facts } = description;
  return describeCommand(run, facts);
}
