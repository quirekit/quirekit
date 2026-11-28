/** One piece of a message too large for a single frame (R17). */
export interface FragmentFrame {
  /** Frame kind. */
  readonly type: "fragment";
  /** Id of the fragmented message, unique per sender and connection. */
  readonly id: string;
  /** Zero-based piece index. */
  readonly index: number;
  /** Number of pieces. */
  readonly count: number;
  /** Piece of the message's JSON text. */
  readonly data: string;
}

/** Receipt of one piece, which keeps the sender's upload deadline alive. */
export interface FragmentAck {
  /** Frame kind. */
  readonly type: "fragment-ack";
  /** Id of the fragmented message. */
  readonly id: string;
  /** Piece received. */
  readonly index: number;
}

/** Limits of the receiving side of a connection. */
export interface FragmentLimits {
  /** Largest frame in UTF-8 bytes; default 1 MB. */
  readonly maxFrameBytes?: number | undefined;
  /** Bytes of unfinished messages a sender may hold at the receiver; default 16 MB. */
  readonly maxPendingBytes?: number | undefined;
  /** Largest complete message in bytes; default 64 MB. */
  readonly maxMessageBytes?: number | undefined;
  /** Milliseconds without a new piece after which an unfinished message is dropped; default 30 s. */
  readonly idleMs?: number | undefined;
}

/** What one received frame produced. */
export interface ReceivedFrame {
  /** A complete message, parsed, when this frame finished one or was one. */
  readonly message?: unknown;
  /** Acknowledgement to send back, for a piece. */
  readonly ack?: FragmentAck | undefined;
  /** The other side acknowledged a piece of a message this side sent. */
  readonly acked?: FragmentAck | undefined;
}
