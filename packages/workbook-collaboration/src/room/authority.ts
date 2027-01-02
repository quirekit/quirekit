import { RoomRuntime } from "@quirekit/collab-service";
import { WorkbookError } from "@quirekit/workbook";
import { readWorkbookActivity } from "./activity/read";
import { assertWorkbookRoomCursor, replayWorkbookRoomLog, workbookRoomPage } from "./log";
import { createWorkbookPresenceBasis } from "./presence";
import { createWorkbookRoomQueries } from "./query/read";
import { validWorkbookRoomCursor, validWorkbookRoomIdentity } from "./request";
import type { WorkbookRoom, WorkbookRoomMember, WorkbookRoomOptions, WorkbookRoomRevision } from "./types";
import { workbookRoomUnavailable } from "./write/errors";
import { openWorkbookRoomWriter } from "./write/owner";

/** @param options - Acquired room, storage and current actor grants. @returns Workbook collaboration authority with its log installed. */
export async function openWorkbookRoom(options: WorkbookRoomOptions): Promise<WorkbookRoom> {
  const { id, store } = options;
  const baseline = store.read(id);
  if (!baseline || !validWorkbookRoomIdentity(id) || !Number.isSafeInteger(options.term) || options.term < 1
    || !validWorkbookRoomCursor(baseline.head) || baseline.head.term !== options.term) throw workbookRoomUnavailable();
  const runtime = new RoomRuntime<WorkbookRoomRevision>(options, baseline.head.term);
  const positions = createWorkbookPresenceBasis(baseline.workbook);
  const writer = await openWorkbookRoomWriter(options, baseline, runtime, member, requireReader, positions.record);
  const { journal } = writer;
  const { session } = journal;

  /** @param actor - Verified account. @returns Its current grant with valid room access. */
  function member(actor: string): WorkbookRoomMember | null {
    const grant = options.member(actor);
    return grant?.id === actor && grant.readable && typeof grant.name === "string" && grant.name.trim() && grant.name.length <= 120 ? grant : null;
  }

  /** @param actor - Verified account. @returns A current readable grant or a generic denial. */
  function requireReader(actor: string): WorkbookRoomMember {
    const grant = member(actor);
    if (!grant) throw new WorkbookError("permission-denied", "This participant has no current workbook access.");
    return grant;
  }

  try {
    await runtime.start();
    await replayWorkbookRoomLog(journal, baseline.workbook, writer.head, store, id, writer.recordCommitted);
    writer.assertOwner();
  } catch (error) {
    runtime.destroy();
    writer.closeDrafts();
    await session.close();
    throw error;
  }

  return {
    clock: Object.freeze({ documentId: id }),
    get state() { return runtime.state; },
    access(actor) { writer.assertOwner(); return requireReader(actor); },
    projectSelection(actor, selection) {
      writer.assertOwner();
      return { member: requireReader(actor), selection: positions.project(selection, writer.head.revision) };
    },
    activity(actor, query) {
      writer.assertOwner(); requireReader(actor);
      return readWorkbookActivity(store, id, writer.head, query, sheet => session.worksheets().some(({ id }) => id === sheet));
    },
    finalizations(actor, query) {
      writer.assertOwner();
      requireReader(actor);
      if (!options.finalization) throw new WorkbookError("command-unavailable", "此协作宿主尚未启用定稿。");
      return writer.finalizations.query(query);
    },
    sync(actor, after) {
      writer.assertOwner();
      const grant = requireReader(actor);
      const head = writer.head;
      if (after !== null) {
        if (!validWorkbookRoomCursor(after)) throw new WorkbookError("invalid-input", "Invalid workbook synchronization cursor.");
        assertWorkbookRoomCursor(store, id, baseline.workbook.revision, head, after);
      }
      const revisions = workbookRoomPage(store, id, after?.sequence ?? 0);
      const caughtUp = (revisions.at(-1)?.sequence ?? after?.sequence ?? 0) === head.sequence;
      return { workbookId: session.id, head: { sequence: head.sequence, revision: head.revision }, writable: grant.writable, history: writer.history(actor),
        ...(caughtUp && grant.writable && { commentActor: { id: grant.id, name: grant.name, moderate: grant.moderateComments === true } }),
        ...(caughtUp && { protection: writer.protection(grant.writable && grant.manageProtectedRanges === true) }),
        ...(caughtUp && options.finalization && { finalization: writer.finalizations.state(grant) }),
        ...(after === null && { baseline: structuredClone(baseline.workbook) }), revisions };
    },
    stage: writer.stage,
    submit: writer.submit,
    lookupReceipt: writer.lookupReceipt,
    describeCollection: writer.describeCollection,
    collect: writer.collect,
    queries: options.worksheetQueries ? createWorkbookRoomQueries(session, store, id, runtime, options.worksheetQueries, () => {
      writer.assertOwner();
      return writer.head;
    }, requireReader) : undefined,
    subscribe(actor, listener) {
      writer.assertOwner();
      requireReader(actor);
      return runtime.subscribe(revision => {
        requireReader(actor);
        listener(revision);
      });
    },
    drain() { return runtime.drain(); },
    destroy() {
      runtime.destroy();
      void runtime.drain().then(() => { writer.closeDrafts(); return session.close(); }).catch(() => undefined);
    }
  };
}
