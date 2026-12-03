import { WorkbookError } from "@quirekit/workbook";
import type { WorkbookRoomMember, WorkbookRoomRecord } from "../types";
import type { WorkbookFinalizationPointer, WorkbookRoomFinalizationAction, WorkbookRoomFinalizationConfirmation,
  WorkbookRoomFinalizationEvent, WorkbookRoomFinalizationMark, WorkbookRoomFinalizationPage,
  WorkbookRoomFinalizationQuery, WorkbookRoomFinalizationState } from "./types";

const pageSize = 12;

/** @param value - An immutable room position. @returns Whether it could identify a mark. */
function isSequence(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

/** @param value - Untrusted decision. @returns Whether this request expresses a valid action. */
export function validWorkbookRoomFinalizationAction(value: WorkbookRoomFinalizationAction | null | undefined): boolean {
  if (!value || typeof value !== "object") return false;
  switch (value.kind) {
    case "mark": return true;
    case "confirm": case "cancel": case "restore": return isSequence(value.sequence);
    case "settings": return typeof value.editorsCanMark === "boolean";
    default: return false;
  }
}

/** @param left - Binding at the current head. @param right - Binding expected by a history operation.
 * @returns Whether the operation still refers to the same review state. */
function samePointer(left: WorkbookFinalizationPointer, right: WorkbookFinalizationPointer): boolean {
  return left.status === right.status && (left.status === "draft" || right.status !== "draft" && left.sequence === right.sequence);
}

/** @returns Room review state reconstructed from the exact accepted order, with no workbook scan on read. */
export function createWorkbookRoomFinalizations() {
  const marks = new Map<number, { readonly mark: Omit<WorkbookRoomFinalizationMark, "confirmations">; readonly issuer: string;
    readonly confirmed: Set<string>; readonly confirmations: WorkbookRoomFinalizationConfirmation[] }>();
  const order: number[] = [];
  let pointer: WorkbookFinalizationPointer = { status: "draft" };
  let editorsCanMark = false;

  /** @param sequence - Checkpoint containing a mark. @returns The original mark and its confirmations. */
  function requireMark(sequence: number) {
    const found = marks.get(sequence);
    if (!found) throw new WorkbookError("invalid-input", "找不到此定稿版本。");
    return found;
  }

  /** @param sequence - Checkpoint containing a mark. @returns Bounded display facts with the latest count. */
  function summary(sequence: number): WorkbookRoomFinalizationMark {
    const { mark, confirmations } = requireMark(sequence);
    return { ...mark, confirmations: confirmations.length };
  }

  /** @param grant - Current authenticated rights. @returns Capability and current review without copying the history. */
  function state(grant: WorkbookRoomMember): WorkbookRoomFinalizationState {
    const mark = pointer.status === "draft" ? undefined : summary(pointer.sequence);
    const current = pointer.status === "current" ? mark : undefined;
    const entry = current && requireMark(current.sequence);
    const canManage = grant.writable && grant.manageFinalizations === true;
    return { status: pointer.status, ...(current && { current }), ...(pointer.status === "changed" && { latest: mark }),
      hasHistory: order.length > 0, confirmed: entry?.confirmed.has(grant.id) === true, canManage,
      canMark: canManage || grant.writable && editorsCanMark, editorsCanMark,
      canCancel: Boolean(entry && grant.writable && (canManage || entry.issuer === grant.id)),
      canRestore: grant.writable && grant.restoreVersions === true };
  }

  /** @param action - Reviewed request. @param grant - Latest host authorization. @param revision - Current authored content.
   * @returns Canonical durable effect, evaluated again before publication. */
  function plan(action: WorkbookRoomFinalizationAction, grant: WorkbookRoomMember, revision: number): WorkbookRoomFinalizationEvent {
    const { current, canManage, canMark, canCancel, canRestore, confirmed } = state(grant);
    if (action.kind === "settings") {
      if (!canManage) throw denied();
      if (editorsCanMark === action.editorsCanMark) throw new WorkbookError("invalid-input", "定稿权限已经是此设置。");
      return { kind: "settings", editorsCanMark: action.editorsCanMark };
    }
    if (action.kind === "mark") {
      if (!canMark) throw denied();
      if (current) throw new WorkbookError("invalid-input", "当前内容已定稿。");
      return { kind: "mark" };
    }
    if (action.kind === "restore") {
      if (!canRestore) throw denied();
      const { mark } = requireMark(action.sequence);
      if (current?.sequence === action.sequence || mark.revision >= revision) {
        throw new WorkbookError("invalid-input", "此定稿已经对应当前内容。");
      }
      return { kind: "restore", before: pointer, after: { status: "current", sequence: action.sequence } };
    }
    if (current?.sequence !== action.sequence) {
      throw new WorkbookError("stale-revision", "此定稿已更新，请查看当前版本。");
    }
    if (action.kind === "cancel" && !canCancel) throw denied();
    if (action.kind === "confirm" && confirmed) throw new WorkbookError("invalid-input", "你已确认此定稿。");
    return { kind: action.kind, sequence: action.sequence };
  }

  /** @param event - Original recovery. @param direction - Direction through author history. @returns Reversible binding. */
  function reverse(event: Extract<WorkbookRoomFinalizationEvent, { kind: "restore" }>, direction: "undo" | "redo"): WorkbookRoomFinalizationEvent {
    const before = direction === "undo" ? event.after : event.before;
    const after = direction === "undo" ? event.before : event.after;
    if (!samePointer(pointer, before)) throw new WorkbookError("operation-conflict", "定稿状态已更新，请从历史定稿重新选择版本。");
    return { kind: "restore", before, after };
  }

  /** @param record - Published operation replayed or durably installed. */
  function record({ sequence, entry: { receipt }, actorId, author, acceptedAt, finalization }: WorkbookRoomRecord): void {
    if (!finalization) {
      // Any authored change releases the active mark. Identical edits and room-only policy changes keep it.
      if (receipt.revision !== receipt.baseRevision && pointer.status === "current") pointer = { ...pointer, status: "changed" };
      return;
    }
    const time = acceptedAt ?? 0;
    if (finalization.kind === "mark") {
      const mark = { sequence, revision: receipt.revision, author, acceptedAt: time };
      order.push(sequence);
      marks.set(sequence, { mark, issuer: actorId, confirmed: new Set([actorId]), confirmations: [{ sequence, author, acceptedAt: time, issuer: true }] });
      pointer = { status: "current", sequence };
    } else if (finalization.kind === "confirm") {
      const entry = requireMark(finalization.sequence);
      if (!entry.confirmed.has(actorId)) {
        entry.confirmed.add(actorId);
        entry.confirmations.push({ sequence, author, acceptedAt: time, issuer: false });
      }
    } else if (finalization.kind === "cancel") {
      pointer = { status: "draft" };
    } else if (finalization.kind === "settings") {
      editorsCanMark = finalization.editorsCanMark;
    } else {
      pointer = finalization.after;
    }
  }

  /** @param action - Authorized paging request. @returns One bounded page ordered by permanent log position. */
  function query(action: WorkbookRoomFinalizationQuery): WorkbookRoomFinalizationPage {
    if (action?.kind === "history" && (action.before === undefined || isSequence(action.before))) {
      const end = action.before === undefined ? order.length : beforeIndex(order, action.before);
      const start = Math.max(0, end - pageSize);
      const entries = order.slice(start, end).reverse().map(summary);
      return { kind: "history", entries, next: start ? entries.at(-1)!.sequence : null };
    }
    if (action?.kind === "confirmations" && isSequence(action.sequence)) {
      const offset = action.offset ?? 0;
      if (Number.isSafeInteger(offset) && offset >= 0) {
        const { confirmations } = requireMark(action.sequence);
        const entries = confirmations.slice(offset, offset + pageSize).map(item => ({ ...item }));
        const end = offset + entries.length;
        return { kind: "confirmations", entries, next: end < confirmations.length ? end : null };
      }
    }
    throw new WorkbookError("invalid-input", "定稿历史的查询参数无效。");
  }

  return { state, plan, reverse, record, query };
}

/** @param values - Ascending durable mark sequence numbers. @param before - Exclusive upper bound.
 * @returns Number of marks before this sequence. */
function beforeIndex(values: readonly number[], before: number): number {
  let lo = 0, hi = values.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (values[mid]! < before) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** @returns A rejected change under this participant's current grants. */
function denied(): WorkbookError {
  return new WorkbookError("permission-denied", "当前成员没有与此定稿相关的管理权限。");
}
