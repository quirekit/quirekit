import type { ComputedRef, Ref } from "vue";
import type { QuireKitTaskRequestContext } from "../../../../components/task/types";

import type { TaskRequestChannel } from "../../../../components/task/types";
export type { TaskRequestChannel, TaskRequestState, ActiveTaskRequest } from "../../../../components/task/types";

/** Private shared request controller; lifecycle owners call end on disposal. */
export interface TaskRequests {
  /** Current session identity; never writable by consumers. */
  readonly sessionId: Readonly<Ref<string | null>>;
  /** Whether the current session has an unfinished submission. */
  readonly submitting: ComputedRef<boolean>;
  /** @returns The allocated session id; synchronous abort listeners may supersede it. */
  begin(): string;
  /** Invalidates both channels before notifying their abort listeners. */
  end(): void;
  /** @returns A newly locked request, or null while closed, occupied, or synchronously invalidated. */
  startSubmission(): QuireKitTaskRequestContext | null;
  /** @returns The replacement search, or null if cancellation reentrancy superseded it. */
  startSearch(): QuireKitTaskRequestContext | null;
  /**
   * Checks identity after asynchronous work or consumer callbacks.
   * @param context - Request including any consumer-added business fields.
   * @param channel - Its independent ownership channel.
   * @returns Whether this exact request still belongs to the active session.
   */
  isCurrent(context: QuireKitTaskRequestContext, channel: TaskRequestChannel): boolean;
  /** @param context - Completed submission; stale completions leave newer work untouched. */
  finishSubmission(context: QuireKitTaskRequestContext): void;
  /** Cancels only the current submission, retaining the session and search. */
  cancelSubmission(): void;
  /** Cancels only the current or pending replacement search. */
  cancelSearch(): void;
}
