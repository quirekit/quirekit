import { isWorkbookPivotMeasureFilter, workbookPivotAxisFieldKey, workbookPivotCaptions, workbookPivotFieldNames,
  type WorkbookPivotFieldSettings, type WorkbookPivotMemberGrouping, type WorkbookPivotMemberLevel, type WorkbookPivotTable } from "@quirekit/workbook";
import { boundedText } from "../view";

/** @param settings - Exact saved report filters and sorts. @returns The model's bounded view of each affected field. */
export function presentWorkbookPivotFieldSettings(settings: readonly WorkbookPivotFieldSettings[]) {
  return settings.map(({ field, level, memberLevel, filter, sort }) => ({
    field, ...(level && { level }), ...(memberLevel && { memberLevel }), ...(sort && { sort }),
    ...(filter?.kind === "members" && { filter: { kind: filter.kind, mode: filter.mode, count: filter.items.length,
      items: filter.items.slice(0, 8).map(item => boundedText(item, 80)),
      ...(filter.items.length > 8 && { truncated: true }) } }),
    ...(filter?.kind === "label" && { filter: { kind: filter.kind, operator: filter.operator, first: boundedText(filter.first, 80),
      ...(filter.second !== undefined && { second: boundedText(filter.second, 80) }) } }),
    ...(isWorkbookPivotMeasureFilter(filter) && { filter })
  }));
}

/** @param table - Proposed report. @param setting - Its axis field. @returns A bounded label with the grouping level when present. */
function fieldName(table: WorkbookPivotTable, { field, level, memberLevel }: WorkbookPivotFieldSettings): string {
  return '"' + boundedText(table.cache.fields[field] ?? "", 60) + '"' + describeWorkbookPivotLevel(level, memberLevel);
}

/** @param operator - Canonical camel-case operator. @returns Text for the user review. */
function operatorText(operator: string): string {
  return operator.replace(/[A-Z]/gu, character => " " + character.toLowerCase());
}

/** @param before - Report before the edit. @param after - Proposed report. @returns Changes to field filters and order. */
export function describeWorkbookPivotFieldSettings(before: WorkbookPivotTable | null, after: WorkbookPivotTable | null): string {
  if (!after) return "";
  const prior = new Map(before?.fieldSettings?.map(entry => [workbookPivotAxisFieldKey(entry), entry]));
  const next = new Map(after.fieldSettings?.map(entry => [workbookPivotAxisFieldKey(entry), entry]));
  const captions = workbookPivotCaptions({ fields: workbookPivotFieldNames(after.cache.fields, after.calculatedFields) }, after.values);

  /** @param index - Zero-based summary slot. @returns Its bounded label in the proposed report. */
  function summaryName(index: number): string { return '"' + boundedText(captions[index]!, 60) + '"'; }

  const changes = [...new Set([...prior.keys(), ...next.keys()])].flatMap(key => {
    const earlier = prior.get(key), current = next.get(key);
    const name = fieldName(after, (current ?? earlier)!);
    const filter = current?.filter;
    const lines: string[] = [];
    if (JSON.stringify(filter) !== JSON.stringify(earlier?.filter)) {
      if (!filter) lines.push("Clear the filter on " + name);
      else if (filter.kind === "members") {
        const items = filter.items.slice(0, 4).map(item => item === null ? "(blank)" : String(boundedText(item, 50)));
        const sample = items.length ? " (" + items.join(", ") + (filter.items.length > 4 ? ", …" : "") + ")" : "";
        lines.push((filter.mode === "include" ? "Keep " : "Exclude ") + filter.items.length
          + (filter.items.length === 1 ? " selected member of " : " selected members of ") + name + sample);
      } else if (filter.kind === "rank") {
        const direction = filter.order === "top" ? "highest" : "lowest";
        const threshold = filter.unit === "items" ? filter.count + " items"
          : filter.unit === "percent" ? filter.count + "% of the cumulative total" : "items reaching a cumulative sum of " + filter.count;
        lines.push("Keep the " + direction + " " + threshold + " of " + name + " by " + summaryName(filter.measure) + " within each parent");
      } else if (filter.kind === "value") {
        lines.push("Filter " + name + " where " + summaryName(filter.measure) + " is " + operatorText(filter.operator) + " " + filter.first
          + (filter.second !== undefined ? " and " + filter.second : ""));
      } else {
        lines.push("Filter " + name + " where its label " + operatorText(filter.operator) + ' "' + boundedText(filter.first, 80) + '"'
          + (filter.second !== undefined ? ' and "' + boundedText(filter.second, 80) + '"' : ""));
      }
    }
    const sort = current?.sort;
    if (JSON.stringify(sort) !== JSON.stringify(earlier?.sort)) {
      const direction = typeof sort === "object" ? sort.direction : sort;
      const basis = typeof sort === "object" ? summaryName(sort.measure) : "label";
      lines.push(sort ? "Sort " + name + " " + (direction === "asc" ? "ascending" : "descending") + " by " + basis
        : "Restore the original order of " + name);
    }
    return lines;
  });
  const order = [...next.values()].filter(entry => isWorkbookPivotMeasureFilter(entry.filter));
  const previous = [...prior.values()].filter(entry => isWorkbookPivotMeasureFilter(entry.filter));
  if (order.length > 1 && JSON.stringify(order.map(workbookPivotAxisFieldKey)) !== JSON.stringify(previous.map(workbookPivotAxisFieldKey))) {
    changes.push("Apply value filters in the order " + order.map(entry => fieldName(after, entry)).join(", then "));
  }
  return changes.length ? " " + changes.join(". ") + "." : "";
}

/** @param groups - Saved member hierarchy per source field. @param fields - Names of the source fields.
 * @returns Compact group names and typed membership for the model. */
export function presentWorkbookPivotMemberGroups(groups: readonly WorkbookPivotMemberGrouping[], fields: readonly string[]) {
  return groups.map(group => {
    const { field, showMembers, parents } = group;
    const fallback = fields[field] + " 分组";
    return { field, ...presentMemberLevel(group, fallback), showMembers: showMembers !== false,
      ...(parents?.length && { parents: parents.map((level, index) => presentMemberLevel(level, fallback + " " + (index + 2))) }) };
  });
}

/** @param level - The named groups at one depth. @param fallback - Default field caption.
 * @returns The bounded configuration visible in the PivotTable directory. */
function presentMemberLevel({ caption, groups }: WorkbookPivotMemberLevel, fallback: string) {
  return { caption: boundedText(caption ?? fallback, 60), groupCount: groups.length,
    groups: groups.slice(0, 8).map(({ name, members }) => ({ name: boundedText(name, 60), memberCount: members.length,
      members: members.slice(0, 12).map(value => boundedText(value, 80)),
      ...(members.length > 12 && { truncated: true }) })),
    ...(groups.length > 8 && { truncated: true }) };
}

/** @param before - Prior PivotTable. @param after - Proposed PivotTable. @returns Its member grouping review. */
export function describeWorkbookPivotMemberGroups(before: WorkbookPivotTable | null, after: WorkbookPivotTable | null): string {
  if (!after) return "";
  const memberGroups = after.memberGroups?.map(group => {
    const source = after.cache.fields[group.field]!;
    const name = boundedText(group.caption ?? source, 60);
    const detail = group.showMembers === false ? group.parents?.length ? "hide source members" : "group totals" : "show members";
    const higher = group.parents?.map((level, index) => boundedText(level.caption ?? source + " 分组 " + (index + 2), 60)
      + " (" + describeMemberLevel(level) + ")") ?? [];
    return [name + " (" + detail + ". " + describeMemberLevel(group) + ")", ...higher].join(", ");
  });
  return memberGroups?.length ? " Custom grouping for " + memberGroups.join(", ") + "."
    : before?.memberGroups?.length ? " Custom grouping removed." : "";
}

/** @param level - One grouping dimension. @returns The names and the sizes of a bounded set of its groups. */
function describeMemberLevel({ groups }: WorkbookPivotMemberLevel): string {
  const labels = groups.slice(0, 8).map(({ name, members }) => boundedText(name, 60) + " with " + members.length + " members");
  if (groups.length > 8) labels.push("and " + (groups.length - 8) + " more groups");
  return labels.join(", ");
}

/** @param level - Derived axis type. @param depth - One-based custom member depth. @returns The layer label in a review line. */
export function describeWorkbookPivotLevel(level: string | undefined, depth: number | undefined): string {
  if (!level) return "";
  return " (" + level + (depth ? " " + depth : "") + ")";
}
