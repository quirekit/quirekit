import type { QuireKitTheme, QuireKitThemeOverrides } from "./types";
import { themeCssVariableNames } from "./variables/names";

const roles = {
  ...themeCssVariableNames,
  components: {
    Popover: { background: "", shadow: "" },
    Menu: { itemHeight: "" },
    Prose: { blockSpace: "", headingSpace: "" },
  },
};

/**
 * Copy only changed paths. Walk the public schema so untyped callers cannot replace
 * palette metadata or introduce arbitrary CSS keys through the override object.
 * @param current - Branch from the parent projection.
 * @param patch - Local role values.
 * @param schema - Permitted branches and leaves.
 * @returns The original branch or a frozen replacement.
 */
function merge(current: object, patch: object, schema: object): object {
  let changed: Record<string, unknown> | undefined;
  for (const [key, value] of Object.entries(patch)) {
    if (value == null || !Object.hasOwn(schema, key)) continue;
    const role = Reflect.get(schema, key);
    const previous = Reflect.get(current, key);
    const nested = typeof role === "object";
    const expected = nested ? "object" : previous === undefined ? "string" : typeof previous;
    if (typeof value !== expected || Array.isArray(value)) continue;
    const next = nested ? merge(previous ?? {}, value, role) : value;
    if (next === previous || (nested && !previous && !Object.keys(next).length)) continue;
    changed ??= { ...current };
    changed[key] = next;
  }
  return changed ? Object.freeze(changed) : current;
}

/**
 * Derive an immutable theme while retaining inherited component choices and untouched roles.
 * @param theme - Explicit theme or nearest provider theme.
 * @param overrides - Partial semantic roles and component defaults.
 * @returns A complete theme for both token consumers and CSS projection.
 */
export function resolveThemeOverrides(theme: QuireKitTheme, overrides?: QuireKitThemeOverrides): QuireKitTheme {
  return overrides ? merge(theme, overrides, roles) as QuireKitTheme : theme;
}
