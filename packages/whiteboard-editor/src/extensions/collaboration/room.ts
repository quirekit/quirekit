import { sharedStates } from "../../plugin";
import type { Board, PageState } from "../../plugin";
import { v4 as uuid } from "uuid";
import { whiteboardMaximumBytes, whiteboardPages } from "@quirekit/whiteboard";
import { changes, check, key, merge, winners } from "./changes";
import { presence } from "./presence";
import type { WhiteboardTransport, Versioned } from "./types";

/** @param board - Local editor. @param name - Scoped room name. @returns Same-origin channel isolated by document and baseline revision. */
function localChannel(board: Board, name: string): WhiteboardTransport {
  const channel = new board.win.BroadcastChannel(name);
  return {
    send: (packet) => channel.postMessage(packet),
    subscribe: (listener) => {
      channel.onmessage = (event) => listener(event.data);
      return () => channel.close();
    }
  };
}

/** @param board - Local owner. @param host - Optional authenticated host transport. @param baseline - Visible document of a new invitation, independent of the local source. @returns A connected room with no persistent cursor or selection fields. */
export function join(board: Board, host?: WhiteboardTransport, baseline?: typeof board.options.document) {
  const source = baseline ?? board.options.document;
  const visible = baseline ? sharedStates() : undefined;
  const actor = uuid(),
    lifetime = new AbortController();
  const room = JSON.stringify(["qk-board-v1", source.id, source.revision]);
  const transport = host ?? localChannel(board, room);
  let clock = 0,
    versions = new Map<string, Versioned>();
  const base = { pages: whiteboardPages(source.scene), active: 0 } as PageState;
  // Baseline registers have no local owner. Identical replicas never replay their base as an edit.
  for (const change of changes({ pages: [], active: 0 }, base)) versions.set(key(change), { ...change, actor: "", clock: 0 });
  /** @param packet - Committed delta or ephemeral presence. */
  function send(packet: object): void {
    if (lifetime.signal.aborted) return;
    try {
      transport.send(JSON.stringify({ room, actor, ...packet }));
    } catch {
      board.warn(board.t("同步失败，请重新连接", "Sync failed. Reconnect to retry."));
    }
  }
  let cursors: ReturnType<typeof presence>;
  /** @param before - Previous immutable book. */
  function publish(before: PageState): void {
    if (board.readOnly || before.pages === board.book.state.pages) return;
    const diff = visible ? changes(visible(before), visible(board.book.state)) : changes(before, board.book.state);
    if (!diff.length) return;
    clock++;
    const entries = diff.map((change) => ({ ...change, actor, clock }));
    for (const entry of entries) versions.set(key(entry), entry);
    send({ kind: "update", entries });
  }
  /** @param entries - One revision. Rebase retained undo states on the same remote changes, without making them local history. */
  function apply(entries: Versioned[]): void {
    const { delta, next } = winners(versions, entries);
    if (!delta.length) return;
    const book = board.book,
      old = book.state;
    const state = merge(old, delta, next);
    check(state);
    const memo = new Map([[old, state]]);
    const rebase = (saved: PageState) => {
      let changed = memo.get(saved);
      if (!changed) {
        changed = merge(saved, delta, next);
        if (!changed.pages.length) changed = state;
        memo.set(saved, changed);
      }
      return changed;
    };
    const rebased = [...book.past, ...book.future].map((entry) => ({
      entry,
      before: rebase(entry.before),
      after: rebase(entry.after)
    }));
    // Only publish history after every affected snapshot has been reconstructed.
    for (const { entry, before, after } of rebased) {
      entry.before = before;
      entry.after = after;
    }
    for (const change of delta) clock = Math.max(clock, change.clock);
    versions = next;
    const id = book.current.id;
    book.state = state;
    board.sources.leave();
    if (delta.some((e) => e.kind === "file") || id !== book.current.id) board.loadImages();
    const retained =
      id === book.current.id ? board.scene.elements.filter((e) => !e.isDeleted && board.selected.has(e.id)).map((e) => e.id) : [];
    board.select(retained);
    board.state();
    board.changed();
  }
  let pending: Versioned[] = [],
    timer = 0;
  /** Wait for local gestures and IME to release the draft before publishing remote state. */
  function flush(): void {
    timer = 0;
    if (lifetime.signal.aborted) return;
    if (board.composing || board.dragging || board.editing || board.pendingPath) {
      timer = board.win.setTimeout(flush, 80);
      return;
    }
    const batch = pending;
    pending = [];
    try {
      apply(batch);
    } catch {
      board.warn(board.t("未应用无效的协作数据", "Invalid shared edit skipped."));
    }
  }
  const unsubscribe = transport.subscribe((packet) => {
    if (lifetime.signal.aborted || typeof packet !== "string" || packet.length > whiteboardMaximumBytes * 2) return;
    try {
      const data = JSON.parse(packet);
      if (data.room !== room || typeof data.actor !== "string" || !data.actor || data.actor === actor) return;
      if (data.kind === "join") {
        if (!board.readOnly) send({ kind: "update", entries: [...versions.values()] });
        cursors?.publish();
      } else if (data.kind === "update" && Array.isArray(data.entries)) {
        if (data.entries.length + pending.length > 25000) return;
        pending.push(...data.entries);
        if (!timer) flush();
      } else if (data.kind === "cursor" || data.kind === "leave")
        cursors?.receive(data.actor, data.kind === "cursor" ? data : undefined);
    } catch {
      /* Ignore unrelated or malformed room traffic. */
    }
  }, () => {
    if (lifetime.signal.aborted) return;
    close(false);
    board.publishSelection(board.selected);
    board.warn(board.t("协作已断开，可重新加入", "Disconnected. Join again to sync."));
  });
  cursors = presence(board, send, host?.name ?? board.t("协作者 ", "Guest ") + actor.slice(0, 4), lifetime.signal);
  /** Disconnect presence and release the transport without changing content. @param notify - Only send a goodbye while connected. */
  function close(notify = true): void {
    if (lifetime.signal.aborted) return;
    if (notify) send({ kind: "leave" });
    lifetime.abort();
    board.win.clearTimeout(timer);
    unsubscribe();
    board.lifetime.signal.removeEventListener("abort", leave);
    board.room = undefined;
    delete board.root.dataset.sharing;
    board.draw();
  }
  const leave = () => close();
  board.lifetime.signal.addEventListener("abort", leave, { once: true });
  board.root.dataset.sharing = "";
  send({ kind: "join" });
  publish(base);
  return { publish, close, paint: cursors.paint };
}

/** @param board - Current workspace. */
export function toggleSharing(board: Board): void {
  if (board.room) board.room.close();
  else
    try {
      board.room = join(board, board.options.transport);
    } catch {
      board.warn(board.t("无法连接协作会话", "Unable to connect to this room."));
    }
}
