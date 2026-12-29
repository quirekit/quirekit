/** Host-owned room with reliable ordered delivery. Use the same base document and revision on all peers. */
export interface WhiteboardTransport {
  /** Optional local pointer label. */
  readonly name?: string;
  /** Stable, opaque room participant identifier for one ballot per account. */
  readonly participantId?: string;
  /** @param packet - Serialized document change or transient pointer for this room. */
  send(packet: string): void;
  /** @param receive - Deliver packets from authenticated room members. @param disconnected - Optional loss notification. @returns Room unsubscribe callback. */
  subscribe(receive: (packet: string) => void, disconnected?: () => void): () => void;
}
