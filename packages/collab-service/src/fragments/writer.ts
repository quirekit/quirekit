import { v4 as uuidv4 } from "uuid";
import type { FragmentFrame } from "./types";

const encoder = new TextEncoder();

/**
 * Serializes a message into frames of at most `maxFrameBytes` UTF-8 bytes:
 * one frame when it fits, otherwise `fragment` frames carrying slices of its
 * JSON text. A slice holds at most a third as many UTF-16 units as the frame
 * limit, so its UTF-8 form stays inside the limit whatever the text.
 *
 * @param message - Message to send.
 * @param maxFrameBytes - Largest frame.
 * @param id - Id for the fragmented message; a uuid by default.
 * @returns Frames in sending order.
 */
export function writeFrames(message: unknown, maxFrameBytes = 1024 * 1024, id: () => string = uuidv4): string[] {
  const text = JSON.stringify(message);
  if (text.length * 3 <= maxFrameBytes || encoder.encode(text).length <= maxFrameBytes) return [text];
  // The envelope around each slice needs room too.
  const slice = Math.max(1, Math.floor((maxFrameBytes - 256) / 3));
  const count = Math.ceil(text.length / slice), messageId = id();
  const frames: string[] = [];
  for (let index = 0; index < count; index++) {
    const frame: FragmentFrame = { type: "fragment", id: messageId, index, count, data: text.slice(index * slice, (index + 1) * slice) };
    frames.push(JSON.stringify(frame));
  }
  return frames;
}
