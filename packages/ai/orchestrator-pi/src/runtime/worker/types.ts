import type { Api, AssistantMessage, AssistantMessageEvent, AssistantMessageEventStream, Model, ProviderStreams } from "@earendil-works/pi-ai";

/** Arguments of one model call as a provider receives it, with authentication already applied. */
export type QuireAiPiStreamCall = Parameters<ProviderStreams["streamSimple"]>;

/** Pi provider APIs a Worker can serve; each is the provider's request implementation, below authentication. */
export type QuireAiPiStreamApi = "openai-completions" | "openai-responses" | "anthropic-messages" | "pi-messages";

/** Which implementation serves a call. */
export interface QuireAiPiStreamTarget {
  /** Provider API. */
  readonly api: QuireAiPiStreamApi;
  /** `streamSimple` for Agent turns and completions, `stream` for raw provider calls. */
  readonly method: "stream" | "streamSimple";
}

/** A model event as it crosses to the main thread: the partial message travels once per batch instead. */
export type QuireAiPiStreamEvent = AssistantMessageEvent extends infer Event
  ? Event extends { readonly partial: AssistantMessage } ? Omit<Event, "partial"> : Event
  : never;

/** Main thread to Worker. */
export type QuireAiPiStreamRequest =
  | {
    readonly type: "stream";
    /** Call identity, unique per page. */
    readonly id: number;
    /** Implementation to call. */
    readonly target: QuireAiPiStreamTarget;
    /** Pi model, as authentication left it. */
    readonly model: Model<Api>;
    /** Transcript context with functions removed. */
    readonly context: unknown;
    /** Call options, credentials included, with the signal and functions removed. */
    readonly options: unknown;
  }
  | { readonly type: "abort"; readonly id: number };

/** Worker to main thread. */
export type QuireAiPiStreamReply =
  | { readonly type: "ready" }
  | {
    readonly type: "events";
    /** Call identity. */
    readonly id: number;
    /** Events in order, consecutive deltas of one content block joined. */
    readonly events: readonly QuireAiPiStreamEvent[];
    /** The message as it stood after the last event of the batch, or null when no event carried one. */
    readonly partial: AssistantMessage | null;
  }
  | {
    readonly type: "failed";
    /** Call identity. */
    readonly id: number;
    /** Why the call could not start. */
    readonly message: string;
  };

/** Either end of the channel: a Worker, its global scope, or a `MessagePort`. */
export interface QuireAiPiStreamPort {
  /** @param message - Cloneable message. */
  postMessage(message: unknown): void;
  /** @param type - Event type. @param listener - Receives messages. */
  addEventListener(type: "message", listener: (event: MessageEvent) => void): void;
  /** Starts a `MessagePort`; Workers start on their own. */
  start?(): void;
}

/** Model calls served by a Worker, shared by every runtime of a page. */
export interface QuireAiPiStreamWorker {
  /**
   * Starts one call in the Worker, or on the main thread when the Worker cannot serve it.
   * @param target - Implementation that serves the call.
   * @param local - The same implementation on the main thread, used when the Worker is unavailable.
   * @param call - Model, context and options as the provider passes them.
   * @returns The call's event stream.
   */
  stream(target: QuireAiPiStreamTarget, local: ProviderStreams["streamSimple"], ...call: QuireAiPiStreamCall): AssistantMessageEventStream;
  /** Stops the Worker; calls still running end with an error. */
  close(): void;
}

/** Collects model events and sends them in batches. */
export interface QuireAiPiEventBatcher {
  /** @param event - Next event from the provider. */
  push(event: AssistantMessageEvent): void;
  /** Sends what is buffered now. */
  flush(): void;
}

/** Options of a connection to a stream Worker. */
export interface QuireAiPiStreamConnectOptions {
  /** Stops the Worker; called by `close`. */
  readonly terminate?: (() => void) | undefined;
  /** Registers a listener for the Worker failing as a whole, such as failing to load. */
  readonly onFailure?: ((listener: () => void) => void) | undefined;
  /** How long the Worker may take to report ready before calls run on the main thread, in milliseconds; default 10 s. */
  readonly readyTimeoutMs?: number | undefined;
}

/** Options of a Worker's call loop. */
export interface QuireAiPiStreamServeOptions {
  /** Provider implementation of an API; tests pass a fake one. Defaults to Pi's implementations. */
  readonly open?: ((api: QuireAiPiStreamApi) => ProviderStreams) | undefined;
  /** Delta batching interval in milliseconds. */
  readonly interval?: number | undefined;
}
