import type { WebSocket } from "ws";

/** Short-lived ciphertext store. No document data or decryption keys belong here. */
export type Room = {
  id: string;
  edit: string;
  view: string;
  peers: Set<WebSocket>;
  frames: Buffer[];
  size: number;
  expires: number;
};
