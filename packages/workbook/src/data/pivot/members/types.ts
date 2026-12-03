import type { WorkbookPivotValue } from "../types";

/** Named set of raw values from one PivotTable source field. */
export interface WorkbookPivotMemberGroup {
  /** Display label of this member group. */
  readonly name: string;
  /** Typed values assigned to the group. */
  readonly members: readonly WorkbookPivotValue[];
}

/** One generated dimension whose named groups contain typed source members. */
export interface WorkbookPivotMemberLevel {
  /** Optional caption of the generated group field. */
  readonly caption?: string | undefined;
  /** Distinct groups selected at this level, expressed as raw source values. */
  readonly groups: readonly WorkbookPivotMemberGroup[];
  /** Native order of visible groups and unassigned values. */
  readonly order?: readonly WorkbookPivotValue[] | undefined;
}

/** The first grouping level and any additional parents for one row or column field. */
export interface WorkbookPivotMemberGrouping extends WorkbookPivotMemberLevel {
  /** Zero-based source column. */
  readonly field: number;
  /** Whether to show the original field after the generated levels. Defaults to true. */
  readonly showMembers?: boolean | undefined;
  /** Optional higher dimensions in order from the first parent to the outermost. */
  readonly parents?: readonly WorkbookPivotMemberLevel[] | undefined;
}

/** Native group field and its discrete mapping in the planned cache. */
export interface WorkbookPivotResolvedMemberField {
  /** Field number after the source columns and previously generated fields. */
  readonly field: number;
  /** Source column used to match and aggregate raw values. */
  readonly sourceField: number;
  /** One-based grouping level, starting with the group closest to the source. */
  readonly memberLevel: number;
  /** Native field number of the immediate parent when there is one. */
  readonly parent?: number | undefined;
  /** Caption of the generated field. */
  readonly name: string;
  /** Raw shared values, including configured members absent from this refresh. */
  readonly sourceItems: readonly WorkbookPivotValue[];
  /** Group item index for each source item in order. */
  readonly mapping: readonly number[];
  /** Generated groups and values left in their own group. */
  readonly items: readonly WorkbookPivotValue[];
}
