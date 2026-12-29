import { whiteboardRecord } from "@quirekit/whiteboard";
import type { Scene } from "../model/types";
import type { WorkshopEntry, WorkshopRecords } from "./types";

/** @param value - Untrusted name or identity. @returns True for a bounded nonempty string. */
function id(value: unknown): value is string {
  return typeof value === "string" && !!value && value.length <= 256;
}

/** @param time - Timestamp supplied by an imported file or peer.
 * @returns Whether it can be formatted as a date in the workshop. */
function validTime(time: unknown): boolean {
  return typeof time === "number" && Number.isSafeInteger(time) && time >= 0 && time <= 8.64e15;
}

/** @param key - Register key. @param value - Detached value from a file or room.
 * @returns Whether the register has a bounded value of its declared kind.
 */
export function validEntry(key: string, value: unknown): value is WorkshopEntry {
  if (!id(key) || !whiteboardRecord(value)) return false;
  switch (value.kind) {
    case "comment":
      return (
        key.startsWith("comment:") &&
        typeof value.text === "string" &&
        value.text.length > 0 &&
        value.text.length <= 2000 &&
        id(value.author) &&
        validTime(value.time) &&
        (value.target === "" || id(value.target)) &&
        (value.reply === "" || (id(value.reply) && value.reply.startsWith("comment:")))
      );
    case "resolved":
      return key.startsWith("resolved:comment:") && typeof value.value === "boolean";
    case "vote":
      return key.startsWith("vote:") && id(value.target) && id(value.round);
    case "poll":
      return (
        key === "poll" &&
        id(value.id) &&
        validTime(value.until) &&
        Array.isArray(value.candidates) &&
        value.candidates.length > 1 &&
        value.candidates.length <= 100 &&
        value.candidates.every(id) &&
        new Set(value.candidates).size === value.candidates.length
      );
    default:
      return false;
  }
}

/** @param value - Complete extension field. @returns Checked data with no executable state. */
export function checkRecords(value: unknown): asserts value is WorkshopRecords | undefined {
  if (value === undefined) return;
  if (!whiteboardRecord(value) || Object.keys(value).length > 4000 || Object.entries(value).some(([k, v]) => !validEntry(k, v)))
    throw new TypeError("Invalid whiteboard discussion");
}

/** @param scene - A checked page. @returns Review data, separate from drawable scene elements. */
export function records(scene: Scene): WorkshopRecords {
  return scene.quirekitWorkshop ?? {};
}

/** @param scene - Existing immutable page. @param updated - Scoped replacements.
 * @returns A new scene without an empty metadata field after the last removal.
 */
export function withRecords(scene: Scene, updated: WorkshopRecords): Scene {
  const { quirekitWorkshop: previous, ...source } = scene;
  return Object.keys(updated).length ? { ...source, quirekitWorkshop: updated } : source;
}
