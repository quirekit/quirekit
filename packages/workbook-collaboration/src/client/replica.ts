import { openWorkbookJournal, WorkbookError, type WorkbookJournal, type WorkbookRange, type WorkbookSessionOptions } from "@quirekit/workbook";
import { workbookCoordinateRevision } from "../room/presence";
import { validWorkbookRoomCursor } from "../room/request";
import type { WorkbookRoomCursor, WorkbookRoomParticipant, WorkbookSelectionRequest } from "../room/types";
import { createWorkbookProtectionReplica } from "./protection";
import type { WorkbookRoomClientState, WorkbookRoomTransport } from "./types";

/** Waiting time before the first reconnection attempt. Later waits double up to the longest one. */
const firstRetryMs = 1000, longestRetryMs = 15_000;

/**
 * @param transport - Authenticated transport supplying only confirmed revisions.
 * @param options - Local calculation and retained layout.
 * @param reconnect - Whether an opened replica retries its reads until the room answers again.
 * @returns Replica loader with a coalescing catch-up lane.
 */
export function createWorkbookRoomReplica(transport: WorkbookRoomTransport, options: Omit<WorkbookSessionOptions, "isEditable">, reconnect = true) {
  let journal: WorkbookJournal | undefined;
  let cursor: WorkbookRoomCursor | null = null;
  let status: WorkbookRoomClientState["status"] = "disconnected";
  let writable = false;
  let history: WorkbookRoomClientState["history"] = { undo: false, redo: false };
  let coordinateRevision = 0;
  const protection = createWorkbookProtectionReplica();
  let finalization: WorkbookRoomClientState["finalization"];
  let participants: readonly WorkbookRoomParticipant[] = [];
  let peers: readonly WorkbookRoomParticipant[] | undefined;
  let peerIdentities: readonly WorkbookRoomParticipant[] = [];
  let visible: readonly WorkbookRoomParticipant[] = [];
  let localSelection: WorkbookSelectionRequest | null = null;
  let advertise = false;
  let sync: Promise<void> | undefined;
  let requested = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  const observers = new Set<(state: WorkbookRoomClientState) => void>();
  const selectionObservers = new Set<(peers: readonly WorkbookRoomParticipant[]) => void>();

  /** @returns A detached clock and confirmed access facts at the local replica. */
  function state(): WorkbookRoomClientState {
    return { cursor: cursor ? { ...cursor } : { sequence: 0, revision: 0 }, history: { ...history }, status, coordinateRevision,
      writable: status === "ready" && writable, activity: status === "ready" && (transport.supportsActivity?.() ?? Boolean(transport.activity)),
      ...(protection.current && { protection: protection.current }),
      ...(finalization && { finalization }),
      participants: status === "ready" ? structuredClone(peers ? peerIdentities : participants) : [] };
  }

  /** Notifies host UI consumers without letting an observer fail synchronization. */
  function publish(): void {
    for (const observer of [...observers]) {
      try { observer(state()); } catch { /* The replica does not own the subscriber. */ }
    }
  }

  /** Releases remote selections until they match the installed workbook layout at this replica. */
  function publishSelections(): void {
    const next = status === "ready" ? (peers ?? []).filter(peer => peer.selection?.coordinateRevision === coordinateRevision) : [];
    if (next.length === visible.length && next.every((peer, index) => peer === visible[index])) return;
    visible = next;
    for (const observer of selectionObservers) {
      try { observer(structuredClone(visible)); } catch { /* The replica does not own the subscriber. */ }
    }
  }

  /** Advertises a queued position only after the matching local journal receipt has installed. */
  function publishLocalSelection(): void {
    if (!advertise || status !== "ready" || !peers || !cursor || localSelection && localSelection.revision > cursor.revision) return;
    advertise = false;
    transport.select?.(localSelection && localSelection.revision >= coordinateRevision ? localSelection : null);
  }

  const detachPresence = transport.subscribePresence?.(incoming => {
    if (!peers && incoming) advertise = true;
    peers = incoming;
    const identities = (incoming ?? []).map(({ id, actorId, name, writable }) => ({ id, actorId, name, writable }));
    const changed = identities.length !== peerIdentities.length || identities.some((peer, index) => {
      const current = peerIdentities[index]!;
      return peer.id !== current.id || peer.name !== current.name || peer.writable !== current.writable;
    });
    peerIdentities = identities;
    if (status === "ready" && changed) publish();
    publishSelections();
  });

  /** @returns Completion after catching up from the last successfully installed revision. */
  function refresh(): Promise<void> {
    requested = true;
    clearTimeout(retry);
    sync ??= catchUp().finally(() => { sync = undefined; });
    return sync;
  }
  const detach = transport.subscribe(() => { void refresh().catch(() => undefined); });

  /** @returns Completion as soon as all current notifications have been observed durably. */
  async function catchUp(): Promise<void> {
    if (status === "closed") throw new WorkbookError("closed", "The workbook room client is closed.");
    try {
      do {
        requested = false;
        const page = await transport.sync(cursor);
        if (isClosed()) throw new WorkbookError("closed", "The workbook room client is closed.");
        if (!validWorkbookRoomCursor(page.head) || cursor && (page.head.sequence < cursor.sequence || page.head.revision < cursor.revision)) throw invalidSequence();
        if (journal ? journal.session.id !== page.workbookId : page.baseline?.id !== page.workbookId) throw invalidSequence();
        if (!journal) {
          if (!page.baseline) throw invalidSequence();
          journal = await openWorkbookJournal(page.baseline, { ...options, isEditable: () => status === "ready" && writable,
            authorizeWrite: scopes => options.authorizeWrite?.(scopes) !== false && protection.authorize(scopes) });
          if (isClosed()) {
            await journal.session.close();
            throw new WorkbookError("closed", "The workbook room client is closed.");
          }
          cursor = { sequence: 0, revision: journal.session.revision };
          coordinateRevision = cursor.revision;
        }
        // Only advance the cursor once calculation and canonical installation both succeed.
        for (const record of page.revisions) {
          if (isClosed()) throw new WorkbookError("closed", "The workbook room client is closed.");
          if (record.sequence !== cursor!.sequence + 1 || record.sequence > page.head.sequence
            || record.entry.receipt.revision > page.head.revision) throw invalidSequence();
          const receipt = await journal.replay(record.entry);
          cursor = { sequence: record.sequence, revision: receipt.revision };
          const layout = workbookCoordinateRevision(coordinateRevision, record.entry);
          if (layout !== coordinateRevision) {
            coordinateRevision = layout;
            publishSelections();
          }
        }
        if (cursor!.sequence < page.head.sequence) {
          if (!page.revisions.length) throw invalidSequence();
          requested = true;
        } else if (page.head.revision !== cursor!.revision) throw invalidSequence();
        if (cursor!.sequence === page.head.sequence) {
          protection.update(page.protection);
          const next = transport.finalizations && page.finalization || undefined;
          if (JSON.stringify(next) !== JSON.stringify(finalization)) {
            finalization = next && Object.freeze({ ...next, current: next.current && Object.freeze({ ...next.current }),
              latest: next.latest && Object.freeze({ ...next.latest }) });
          }
        }
        writable = page.writable;
        history = page.history;
        participants = page.participants ?? [];
      } while (requested);
      status = "ready";
      failures = 0;
      publish();
      publishSelections();
      publishLocalSelection();
    } catch (error) {
      if (!isClosed()) {
        if (error instanceof WorkbookError && error.code === "permission-denied") await close();
        else {
          status = "disconnected";
          // A room that never opened belongs to its caller, which decides whether to try again.
          if (reconnect && journal) {
            clearTimeout(retry);
            retry = setTimeout(() => { void refresh().catch(() => undefined); }, Math.min(longestRetryMs, firstRetryMs * 2 ** failures++));
          }
          publish();
          publishSelections();
        }
      }
      throw error;
    }
  }

  /** @returns Whether the client was deliberately destroyed. */
  function isClosed(): boolean { return status === "closed"; }

  /** @returns Completion after the browser projection is detached. */
  async function close(): Promise<void> {
    if (isClosed()) return;
    status = "closed";
    clearTimeout(retry);
    detach();
    detachPresence?.();
    try { transport.close(); } finally {
      // Consumers first detach their mounted read views, then the underlying calculation and reads close.
      publish();
      publishSelections();
      observers.clear();
      selectionObservers.clear();
      await journal?.session.close();
    }
  }

  return {
    state, refresh, close, isClosed,
    /** @param sequence - Durable operation position, including no-ops.
     * @returns Whether this live replica has installed that position. */
    hasApplied(sequence: number): boolean {
      return !isClosed() && cursor !== null && cursor.sequence >= sequence;
    },
    /** @param range - Selection in the current canonical worksheet, or null. */
    select(range: WorkbookRange | null): void {
      if (isClosed() || !journal || !transport.select) return;
      localSelection = range ? { range: { ...range }, revision: journal.session.revision } : null;
      advertise = true;
      publishLocalSelection();
    },
    /** @param listener - Consumer of stable projected coordinates. @returns Releases the observer. */
    subscribeSelections(listener: (peers: readonly WorkbookRoomParticipant[]) => void) {
      selectionObservers.add(listener);
      listener(structuredClone(visible));
      return () => { selectionObservers.delete(listener); };
    },
    /** @returns Trusted projection port for authorized room checkpoints. */
    draftJournal(): WorkbookJournal {
      if (!journal || !cursor) throw invalidSequence();
      return journal;
    },
    /** @returns Independently calculated replica after the bootstrap. */
    workbook() {
      if (!journal || !cursor) throw invalidSequence();
      return journal.session;
    },
    /** @param listener - Current role, revision and connectivity observer. @returns Unsubscribe callback. */
    subscribe(listener: (state: WorkbookRoomClientState) => void) {
      observers.add(listener);
      return () => { observers.delete(listener); };
    }
  };
}

/** @returns Error requiring retransmission from the last valid predecessor. */
function invalidSequence(): WorkbookError { return new WorkbookError("stale-revision", "The workbook synchronization log is incomplete."); }
