import { mergeOptions } from "./options";
import type { DefinitionLayer } from "./types";

/**
 * Resolves defaults and configuration patches without retaining installation state.
 * @param layer - Final declaration layer.
 * @param context - Final declaration identity available to addOptions.
 * @returns Fresh options, with parent hooks evaluated in the final identity.
 */
export function resolveOptions(layer: DefinitionLayer | undefined, context: object): unknown {
  if (!layer) return {};
  const method = layer.config.addOptions;
  const defaults = method === undefined ? resolveOptions(layer.parent, context)
    : (method as (...args: never[]) => unknown).call({ ...context,
      parent: layer.parent ? () => resolveOptions(layer.parent, context) : undefined });
  return mergeOptions(defaults, layer.options);
}
