/** What one retained table layout was made from. */
export interface QuireTablePlacementKey {
  /** Immutable source of the table. */
  readonly source: object;
  /** Everything but the position the layout depends on, compared by identity. */
  readonly conditions: readonly unknown[];
  /** Start of the table in document space. */
  readonly origin: { readonly x: number; readonly y: number };
}

/** One table's retained layouts, all made from the same conditions. */
interface RetainedTablePlacements<Layout> {
  /** Everything but the position the layouts depend on. */
  readonly conditions: readonly unknown[];
  /** Layouts by position, least recently used first. */
  readonly layouts: Map<string, Layout>;
}

/**
 * Retains the layouts of a table at the positions it was last tried at.
 *
 * Wrapping text around objects lays a section out several times, with the
 * tables below at a different height each time, and the next keystroke tries
 * the same heights again. Any other change discards every layout of the table.
 */
export class QuireTablePlacementCache<Layout> {
  private readonly tables = new WeakMap<object, RetainedTablePlacements<Layout>>();

  /**
   * Creates an empty cache.
   *
   * @param maximumPlacements - Most layouts kept for one table; the default covers every attempt of one wrapping.
   */
  constructor(private readonly maximumPlacements = 8) {}

  /**
   * Reads the layout made from the same conditions at the same position.
   *
   * @param key - Current source, conditions and position.
   * @returns Retained layout, or undefined when it has to be made.
   */
  read(key: QuireTablePlacementKey): Layout | undefined {
    const table = this.tables.get(key.source);
    if (table === undefined || !hasSameConditions(table.conditions, key.conditions)) return undefined;
    const position = `${key.origin.x},${key.origin.y}`;
    const layout = table.layouts.get(position);
    if (layout !== undefined) {
      table.layouts.delete(position);
      table.layouts.set(position, layout);
    }
    return layout;
  }

  /**
   * Retains a new layout; other conditions discard every earlier one.
   *
   * @param key - Source, conditions and position the layout was made from.
   * @param layout - Accepted layout.
   */
  write(key: QuireTablePlacementKey, layout: Layout): void {
    let table = this.tables.get(key.source);
    if (table === undefined || !hasSameConditions(table.conditions, key.conditions)) {
      table = { conditions: key.conditions, layouts: new Map() };
      this.tables.set(key.source, table);
    }
    table.layouts.set(`${key.origin.x},${key.origin.y}`, layout);
    if (table.layouts.size > this.maximumPlacements) table.layouts.delete(table.layouts.keys().next().value!);
  }
}

/**
 * Compares two lists of conditions.
 *
 * @param left - Retained conditions.
 * @param right - Current conditions.
 * @returns Whether every condition is identical.
 */
function hasSameConditions(left: readonly unknown[], right: readonly unknown[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
