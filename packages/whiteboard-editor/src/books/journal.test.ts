import { expect, test } from "vitest";
import type { WhiteboardBookEntry, WhiteboardLibrary } from "@quirekit/whiteboard";
import type { WhiteboardEditor } from "../board/types";
import { PageJournal } from "./journal";

test("a successful save never acknowledges strokes made while it was writing", async () => {
  const start = { id: "book", draft: false } as WhiteboardBookEntry;
  const owner = new EventTarget() as Window;
  const events: string[] = [];
  const saved: number[] = [];
  let release!: () => void;
  const block = new Promise<void>((done) => {
    release = done;
  });
  const store = {
    async save(current: WhiteboardBookEntry, change: { page: { scene: { size: number } } }) {
      saved.push(change.page.scene.size);
      await block;
      return current;
    }
  } as unknown as WhiteboardLibrary;
  const journal = new PageJournal(store, start, "p", owner, (status) => events.push(status));
  let size = 1;
  journal.ready({ getPage: () => ({ id: "p", scene: { size } }) } as unknown as WhiteboardEditor);
  journal.change();
  const first = journal.save(false);
  await Promise.resolve();
  expect(saved).toEqual([1]);
  size++;
  journal.change();
  release();
  await first;
  expect(events.at(-1)).toBe("pending");
  expect(owner.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(false);
  await journal.save();
  expect(events.at(-1)).toBe("saved");
  expect(saved).toEqual([1, 2]);
  expect(owner.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(true);
  journal.close();
});
