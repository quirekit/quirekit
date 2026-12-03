import { RosterChannel } from "@quirekit/collab-service";
import type { WorkbookPresenceSelection, WorkbookRoomMember, WorkbookRoomParticipant, WorkbookSelectionRequest } from "../../room/types";
import type { WorkbookSocketMessage } from "../../wire/types";
import type { WorkbookSocketHosted, WorkbookSocketPeer } from "./types";

/** @param lease - Rooms have separate durable and ephemeral authorities. @param owner - This exact connection.
 * @param actor - Verified account. @param enabled - Peer negotiated bounded presence deltas.
 * @param send - Ordered authorized socket output. @param wake - Compatibility signal on member join/leave for earlier clients.
 * @param lostAccess - Closes the exact connection if its queued position loses the authority to publish.
 * @returns This connection's advertised participant and authorized roster channel. */
export function createWorkbookSocketPresence(lease: WorkbookSocketHosted, owner: string, actor: string, enabled: boolean,
  send: (message: WorkbookSocketMessage) => Promise<void>, wake: () => void, lostAccess: (error: unknown) => void) {
  const { room, presence } = lease;
  let selection: WorkbookPresenceSelection | null = null;
  let selectionAt = 0;
  let lastInput = -Infinity;
  let pending: WorkbookSelectionRequest | null | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: boolean | undefined;
  presence.connect(owner);

  /** @param withSelection - Include temporal location when the reader advertises support. @returns One current connection per remote account. */
  function peers(withSelection: boolean): WorkbookRoomParticipant[] {
    const active = new Map<string, WorkbookSocketPeer>();
    for (const peer of presence.list(owner)) {
      if (peer.actorId === actor) continue;
      if ((active.get(peer.actorId)?.selectionAt ?? -1) <= peer.selectionAt) active.set(peer.actorId, peer);
    }
    return [...active.values()].map(({ actorId, name, writable, selection }) => ({ id: actorId, actorId, name, writable,
      ...(withSelection && selection && { selection }) }));
  }

  /** @param grant - Currently authorized member. */
  function advertise({ name, writable }: WorkbookRoomMember): void {
    if (writing !== undefined && writing !== writable) wake();
    writing = writable;
    presence.reserve(presence.get(owner), true);
    presence.put(owner, { active: true, owner, clientId: owner, sequence: 0,
      peer: { id: owner, actorId: actor, name, writable, selectionAt, ...(selection && { selection }) } });
  }

  const roster = new RosterChannel({ subscribe: listener => presence.subscribe(listener), list: () => peers(enabled) }, owner, async value => {
    if (enabled) await send({ kind: "presence", value });
    else wake();
  });

  /** Installs the most recent position even when multiple frames arrive together after network delay. */
  function publishSelection(): void {
    timer = undefined;
    if (pending === undefined) return;
    const next = pending;
    pending = undefined;
    lastInput = performance.now();
    try {
      const { member, selection: checked } = room.projectSelection(actor, next);
      if (checked === undefined) return;
      selectionAt = Date.now();
      selection = checked;
      advertise(member);
    } catch (error) { lostAccess(error); }
  }

  return {
    /** @returns Initial roster at authentication. Earlier transports obtain membership through synchronization. */
    initial() { const initial = roster.initial(); return enabled ? initial : undefined; },
    /** @returns Current member identities for the regular revision handshake. */
    members: () => peers(false),
    /** Revalidates the socket's grant and renews its presence. */
    renew() { advertise(room.access(actor)); },
    /** @param next - Camera-independent selection, or null to withdraw the selection. */
    receive(next: WorkbookSelectionRequest | null) {
      if (!enabled) return;
      pending = next;
      if (timer !== undefined) return;
      const remaining = 90 - (performance.now() - lastInput);
      if (remaining > 0) timer = setTimeout(publishSelection, remaining);
      else publishSelection();
    },
    /** Removes all connection-owned temporary state. */
    close() { clearTimeout(timer); pending = undefined; roster.destroy(); presence.disconnect(owner); }
  };
}
