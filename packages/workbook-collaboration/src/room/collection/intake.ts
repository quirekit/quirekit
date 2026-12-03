import { WorkbookError, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { validate as isUuid } from "uuid";
import { workbookRoomBytes } from "../log";
import type { WorkbookRoomCursor, WorkbookRoomEdit, WorkbookRoomMember, WorkbookRoomStore } from "../types";
import { readWorkbookCollectionAnswers, WorkbookCollectionAnswerError, workbookCollectionAnswerLimit } from "./answers";
import { planWorkbookCollectionAppend } from "./append";
import { describeWorkbookCollection, workbookCollectionFieldLimit } from "./binding";
import { createWorkbookCollectionPositions } from "./positions";
import type { WorkbookCollectionDraft, WorkbookCollectionGrant, WorkbookCollectionSubmission } from "./types";

/** @param input - Untrusted response held by the host. @returns Bounded and detached intake request. */
export function captureWorkbookCollectionSubmission(input: WorkbookCollectionSubmission) {
  if (typeof input?.id !== "string" || !isUuid(input.id) || !Array.isArray(input.answers)
    || input.answers.length > workbookCollectionFieldLimit || input.answers.some(value => typeof value !== "string" || value.length > workbookCollectionAnswerLimit)) {
    throw new WorkbookCollectionAnswerError("", "请按当前表单填写后提交。");
  }
  const value = { id: input.id, answers: [...input.answers] };
  return { value, bytes: workbookRoomBytes(value) };
}

/** @param book - Canonical workbook in the room writer. @param store - Shared log. @param room - Durable room namespace.
 * @param member - Live member authority. @returns Intake policy and native append planning within the serialized write lane. */
export function createWorkbookCollectionIntake(book: WorkbookSession, store: WorkbookRoomStore, room: string,
  member: (actor: string) => WorkbookRoomMember | null) {
  const headers = createWorkbookCollectionPositions(store, room);
  return {
    /** @param owner - Current publisher. @param draft - Reviewed header and fields. @param head - Confirmed cursor.
     * @returns A private binding ready to publish in the host catalog. */
    describe(owner: WorkbookRoomMember, draft: WorkbookCollectionDraft, head: WorkbookRoomCursor) {
      if (!owner.writable || !owner.manageCollections) throw deniedWorkbookCollection();
      if (draft?.basis?.revision !== head.revision || draft.basis.sequence !== head.sequence) {
        throw new WorkbookError("stale-revision", "工作簿已更新，请重新确认表头。");
      }
      const form = describeWorkbookCollection(book, draft, head.sequence);
      if (owner.authorizeWrite?.([form.header]) === false) throw deniedWorkbookCollection();
      return form;
    },
    /** @param value - Captured submission. @param resolve - Current host form credential. @param head - Confirmed cursor.
     * @returns Original outcome on retry, or the scoped append to commit. */
    plan(value: WorkbookCollectionSubmission, resolve: () => WorkbookCollectionGrant | null, head: WorkbookRoomCursor) {
      const grant = resolve();
      const owner = grant && member(grant.owner);
      if (!grant || !owner?.writable || !owner.manageCollections) throw deniedWorkbookCollection();
      const operationId = `collection:${grant.id}:${value.id}`;
      const request = JSON.stringify({ form: grant.id, answers: value.answers });
      const previous = store.lookup(room, owner.id, operationId);
      if (previous) {
        if (previous.request !== request) throw new WorkbookError("operation-conflict", "本次提交身份已被不同答案使用。");
        return { kind: "recorded", outcome: { sequence: previous.sequence, receipt: previous.entry.receipt } } as const;
      }
      const inputs = readWorkbookCollectionAnswers(grant.form.fields, value.answers, book.dateSystem);
      const { commands, scope } = planWorkbookCollectionAppend(book, grant.form, headers(grant, head.sequence), inputs);
      const operation: WorkbookRoomEdit = { kind: "edit", operationId, basis: head, commands };

      /** @returns Current delegated append grant limited to this response's actual cells. */
      const writer = (): WorkbookRoomMember | null => {
        const current = resolve();
        const authority = current?.id === grant.id && current.owner === owner.id ? member(owner.id) : null;
        if (!authority?.writable || !authority.manageCollections) return null;
        return { ...authority, name: "收集表 · " + grant.form.title, manageProtectedRanges: false,
          authorizeWrite: ranges => authority.authorizeWrite?.(ranges) !== false && ranges.every(range => scope.some(target => sameCell(target, range))) };
      };
      return { kind: "write", actorId: owner.id, request, operation, writer } as const;
    }
  };
}

/** @param target - Cell authorized for this answer. @param range - Native write scope. @returns Whether the write is limited to that cell. */
function sameCell(target: WorkbookRange, range: WorkbookRange): boolean {
  return range.sheetId === target.sheetId && range.startRow === target.startRow && range.endRow === target.endRow
    && range.startColumn === target.startColumn && range.endColumn === target.endColumn;
}

/** @returns Generic denial for expired collection access or unsupported room configuration. */
export function deniedWorkbookCollection(): WorkbookError {
  return new WorkbookError("permission-denied", "当前收集权限已暂停或不可用。");
}
