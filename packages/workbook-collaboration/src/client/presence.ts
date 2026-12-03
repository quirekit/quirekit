import type { RosterDelta } from "@quirekit/collab-service";
import type { WorkbookRoomParticipant, WorkbookSelectionRequest } from "../room/types";

const selectionInterval = 125;

/** @param send - Consumes an offered selection, returning false while the live socket is backpressured.
 * @returns A coalesced local position sender and separate remote roster. */
export function createWorkbookSocketPresence(send: (input: WorkbookSelectionRequest | null) => boolean) {
  let peers: Map<string, WorkbookRoomParticipant> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let next: WorkbookSelectionRequest | null = null;
  let sentAt = -Infinity;
  const observers = new Set<(value: readonly WorkbookRoomParticipant[] | undefined) => void>();

  /** @returns Current roster snapshot, isolated from socket message mutation. */
  function snapshot() { return peers ? [...peers.values()] : undefined; }

  /** Delivers one ephemeral roster update without triggering durable synchronization. */
  function publish(): void {
    const value = snapshot();
    for (const observer of observers) { try { observer(value); } catch { /* A UI subscriber cannot close a room socket. */ } }
  }

  /** Sends only the latest selected range, independently of input and grid repaint. */
  function flush(): void {
    timer = undefined;
    sentAt = performance.now();
    if (!send(next)) timer = setTimeout(flush, selectionInterval);
  }

  return {
    /** @param initial - Seed for a newly confirmed socket generation, or undefined for an older host or a lost socket. */
    reset(initial?: readonly WorkbookRoomParticipant[]) {
      clearTimeout(timer); timer = undefined; next = null;
      peers = initial && new Map(initial.map(peer => [peer.id, peer]));
      sentAt = -Infinity;
      publish();
    },
    /** @param delta - Ordered update from the current connection only. */
    receive(delta: RosterDelta<WorkbookRoomParticipant>) {
      if (!peers || !delta || !Array.isArray(delta.removed) || !Array.isArray(delta.upserts)) return;
      for (const id of delta.removed) peers.delete(id);
      for (const peer of delta.upserts) { if (peer && typeof peer.id === "string") peers.set(peer.id, peer); }
      publish();
    },
    /** @param selection - Most recent browser position. Clears cancel any pending older position. */
    select(selection: WorkbookSelectionRequest | null) {
      next = selection;
      if (timer !== undefined) return;
      const delay = selectionInterval - (performance.now() - sentAt);
      if (delay > 0) timer = setTimeout(flush, delay);
      else flush();
    },
    /** @param listener - Consumer of ephemeral changes. @returns Releases the listener. */
    subscribe(listener: (peers: readonly WorkbookRoomParticipant[] | undefined) => void) {
      observers.add(listener);
      listener(snapshot());
      return () => { observers.delete(listener); };
    }
  };
}
