import { expect, it, vi } from "vitest";
import { createItem } from "../model/objects";
import type { Item } from "../model/types";
import type { Board } from "../session";
import { FileSession } from "./session";
import type { WhiteboardFileSource } from "./types";

/** @param namespace - Owning service. @param fileId - File. @returns A placed card. */
const card = (namespace: string, fileId: string): Item => ({
  ...createItem("rectangle", { x: 0, y: 0 }), customData: { quirekitKind: "file", reference: { namespace, fileId } }
});

it("tells the host which cards were deleted and undoes only that deletion", () => {
  const past: object[] = [{}], history = vi.fn(() => void past.pop());
  const board = { options: {}, root: { dataset: {} }, readOnly: false, lifetime: new AbortController(), book: { past }, history, draw() {} };
  const session = new FileSession(board as unknown as Board), removed = vi.fn<NonNullable<WhiteboardFileSource["removed"]>>();
  session.views.source = { namespace: "studio", removed };
  session.removed([createItem("rectangle", { x: 0, y: 0 }), card("other", "x")]);
  expect(removed).not.toHaveBeenCalled();
  session.removed([card("studio", "bid"), createItem("text", { x: 0, y: 0 })]);
  const [references, undo] = removed.mock.calls[0]!;
  expect(references).toEqual([{ namespace: "studio", fileId: "bid" }]);
  past.push({});
  expect(undo()).toBe(false);
  past.pop();
  expect(undo()).toBe(true);
  expect(undo()).toBe(false);
  expect(history).toHaveBeenCalledTimes(1);
});
