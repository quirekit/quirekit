import { WorkbookError } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { readWorkbookSocketFailure, workbookSocketAccessWithdrawn, workbookSocketProtocol } from "../wire/protocol";
import type { WorkbookSocketMessage, WorkbookSocketRequest, WorkbookSocketTransportOptions } from "../wire/types";
import { createWorkbookSocketPresence } from "./presence";
import type { WorkbookSocketBinding, WorkbookSocketResponse } from "./socket-types";
import type { WorkbookRoomTransport } from "./types";

/** @param options - Room endpoint and short-lived credential from the host.
 * @returns Browser-compatible WebSocket transport for the native workbook synchronization client. */
export function createWorkbookSocketTransport(options: WorkbookSocketTransportOptions): WorkbookRoomTransport {
  const endpoint = new URL(options.url);
  if ((endpoint.protocol !== "ws:" && endpoint.protocol !== "wss:") || endpoint.username || endpoint.password || endpoint.hash) {
    throw new WorkbookError("invalid-input", "Use a WebSocket workbook endpoint without embedded credentials.");
  }
  const timeoutMs = options.timeoutMs ?? 12_000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000) throw new RangeError("Invalid workbook socket timeout.");
  const listeners = new Set<() => void>();
  let active: WorkbookSocketBinding | undefined;
  let closed = false;
  let withdrawn = false;
  const presence = createWorkbookSocketPresence(value => {
    if (!active?.authenticated || !active.presence || active.socket.readyState !== WebSocket.OPEN) return true;
    if (active.socket.bufferedAmount >= 64 * 1024) return false;
    try { active.socket.send(JSON.stringify({ kind: "selection", value })); }
    catch { /* The authoritative connection reports its own lifecycle. */ }
    return true;
  });

  /** Notifies consumers to check the durable cursor and current grant. */
  function wake(): void {
    for (const listener of [...listeners]) {
      try { listener(); } catch { /* Disconnecting a host observer cannot affect other requests. */ }
    }
  }

  /** @param binding - Socket from which the message originated. @param event - One authenticated protocol frame. */
  function message(binding: WorkbookSocketBinding, event: MessageEvent): void {
    if (active !== binding || typeof event.data !== "string") return;
    let value: WorkbookSocketMessage;
    try { value = JSON.parse(event.data) as WorkbookSocketMessage; }
    catch { binding.socket.close(1008, "Invalid workbook reply"); return; }
    if (!value || typeof value !== "object") { binding.socket.close(1008, "Invalid workbook reply"); return; }
    if (value.kind === "wake") { if (binding.authenticated) wake(); return; }
    if (value.kind === "presence") { if (binding.authenticated && binding.presence) presence.receive(value.value); return; }
    const pending = binding.pending.get(value.id);
    if (!pending) return;
    binding.pending.delete(value.id);
    clearTimeout(pending.timeout);
    if (value.kind === "error") pending.reject(readWorkbookSocketFailure(value.error));
    else pending.resolve(value);
  }

  /** @param binding - Exact ended connection. @param code - Connection close classification from the host. */
  function disconnected(binding: WorkbookSocketBinding, code: number): void {
    const revoked = code === workbookSocketAccessWithdrawn;
    for (const call of binding.pending.values()) { clearTimeout(call.timeout); call.reject(revoked ? denied() : unavailable()); }
    binding.pending.clear();
    if (active !== binding) return;
    withdrawn = revoked;
    active = undefined;
    presence.reset();
    if (!closed && binding.authenticated) wake();
  }

  /** @param binding - Active socket generation. @param request - Correlated protocol invocation.
   * @returns Response or a failure without changing the logical operation ID. */
  function invoke(binding: WorkbookSocketBinding, request: Exclude<WorkbookSocketRequest, { kind: "selection" }>): Promise<WorkbookSocketResponse> {
    return send(binding, request.id, JSON.stringify(request));
  }

  /** @param binding - Authenticated or connecting socket generation. @param id - RPC identity in the encoded frame.
   * @param frame - Immutable wire request. @returns Only the reply associated with this generation and ID. */
  function send(binding: WorkbookSocketBinding, id: string, frame: string): Promise<WorkbookSocketResponse> {
    if (binding.socket.readyState !== WebSocket.OPEN || active !== binding) return Promise.reject(unavailable());
    if (binding.pending.size >= 8) return Promise.reject(new WorkbookError("resource-limit", "The workbook transport has too many unfinished requests."));
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        binding.pending.delete(id);
        reject(unavailable());
        binding.socket.close();
      }, timeoutMs);
      binding.pending.set(id, { resolve, reject, timeout });
      try { binding.socket.send(frame); }
      catch (error) { binding.pending.delete(id); clearTimeout(timeout); reject(error); }
    });
  }

  /** @returns An authenticated socket, sharing one handshake with concurrent callers. */
  async function connect(): Promise<WorkbookSocketBinding> {
    if (closed) throw new WorkbookError("closed", "The workbook connection is closed.");
    if (withdrawn) throw denied();
    if (active && (active.socket.readyState === WebSocket.CONNECTING || active.socket.readyState === WebSocket.OPEN)) {
      const current = active;
      await current.ready;
      return current;
    }
    if (active) presence.reset();
    const socket = new WebSocket(endpoint, workbookSocketProtocol);
    let binding: WorkbookSocketBinding;
    const ready = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => { socket.close(); reject(unavailable()); }, timeoutMs);
      socket.addEventListener("close", event => {
        clearTimeout(timeout);
        disconnected(binding, event.code);
        reject(withdrawn ? denied() : unavailable());
      }, { once: true });
      // Some runtimes report a refused handshake only as an error, without a close event.
      socket.addEventListener("error", () => {
        if (socket.readyState === WebSocket.OPEN || active !== binding || binding.authenticated) return;
        clearTimeout(timeout);
        disconnected(binding, 1006);
        reject(unavailable());
      }, { once: true });
      socket.addEventListener("open", () => {
        clearTimeout(timeout);
        void invoke(binding, { kind: "hello", id: uuidv4(), room: options.room, credential: options.credential, presence: true }).then(response => {
          if (response.kind !== "ready" || active !== binding) throw unavailable();
          binding.authenticated = true;
          binding.presence = Array.isArray(response.peers);
          binding.activity = response.activity === true;
          binding.stages = response.stages === true;
          binding.receipts = response.receipts === true;
          presence.reset(binding.presence ? response.peers : undefined);
          resolve();
        }).catch(error => { reject(error); socket.close(); });
      }, { once: true });
    });
    binding = { socket, ready, pending: new Map(), authenticated: false, presence: false, activity: false, stages: false, receipts: false };
    active = binding;
    socket.addEventListener("message", event => message(binding, event));
    await ready;
    return binding;
  }

  return {
    async sync(after) {
      const reply = await invoke(await connect(), { kind: "sync", id: uuidv4(), after });
      if (reply.kind !== "synced") throw unavailable();
      return reply.value;
    },
    supportsStages: () => active?.stages === true,
    async stage(request) {
      const binding = await connect();
      if (!binding.stages) throw new WorkbookError("command-unavailable", "The workbook host does not provide staged edits.");
      const reply = await invoke(binding, { kind: "stage", id: uuidv4(), request });
      if (reply.kind !== "staged") throw unavailable();
      return reply.value;
    },
    async submit(operation) {
      // Capture the reviewed payload before any await. Decode it only if the reply is lost.
      const request = { kind: "submit", id: uuidv4(), operation } satisfies WorkbookSocketRequest;
      const frame = JSON.stringify(request);
      const binding = await connect();
      try {
        const reply = await send(binding, request.id, frame);
        if (reply.kind !== "accepted") throw unavailable();
        return reply.value;
      } catch (error) {
        // A dropped reply can follow a successful commit. Never repeat a write or override a known rejection.
        if (error instanceof WorkbookError || !binding.receipts || closed || withdrawn) throw error;
        const current = await connect();
        if (!current.receipts) throw error;
        const original = JSON.parse(frame) as typeof request;
        const saved = await invoke(current, { kind: "receipt", id: uuidv4(), operation: original.operation });
        if (saved.kind !== "receipt-result") throw error;
        if (!saved.value) throw new Error("暂未查到这次操作的保存记录。请核对工作簿后重试。", { cause: error });
        return saved.value;
      }
    },
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    select: presence.select,
    subscribePresence: presence.subscribe,
    supportsActivity: () => active?.activity === true,
    async activity(query) {
      const binding = await connect();
      if (!binding.activity) throw new WorkbookError("command-unavailable", "The workbook host does not provide activity history.");
      const reply = await invoke(binding, { kind: "activity", id: uuidv4(), query });
      if (reply.kind !== "activity-page") throw unavailable();
      return reply.value;
    },
    async finalizations(query) {
      const reply = await invoke(await connect(), { kind: "finalizations", id: uuidv4(), query });
      if (reply.kind !== "finalization-page") throw unavailable();
      return reply.value;
    },
    close() {
      closed = true;
      listeners.clear();
      presence.reset();
      active?.socket.close();
    }
  };
}

/** @returns Retryable transport error with no claim that an unacknowledged write was aborted. */
function unavailable(): Error { return new Error("The workbook connection was interrupted. Reconnect and retry the same operation."); }

/** @returns Confirmed, non-retryable withdrawal of this credential. */
function denied(): WorkbookError { return new WorkbookError("permission-denied", "The host withdrew access to this workbook."); }
