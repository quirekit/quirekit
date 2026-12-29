import { expect, it } from "vitest";
import { createDocumentFixture } from "./fixture.test-support";
import { createDocumentReviewProgress } from "./progress";
import type { QuireDocumentEvent } from "./types";

it("follows edits written without tracking through a rejection, undo and redo", () => {
  const editor = createDocumentFixture();
  const events: QuireDocumentEvent[] = [];
  const progress = createDocumentReviewProgress(editor, undefined, event => { events.push(event); });
  progress.open("r", true);
  expect(progress.follow("r")?.direct).toBe("waiting");
  const before = editor.state.doc;
  /** Writes the change a rejection makes; an undo and a redo return to exactly the same documents. */
  const takeBack = () => editor.commands.command(({ tr }) => { tr.insertText("Back ", 1); return true; });
  takeBack();
  progress.decided("r", "rejected", { before, after: editor.state.doc });
  expect(progress.follow("r")?.direct).toBe("rejected");
  editor.commands.command(({ tr }) => { tr.delete(1, 6); return true; });
  expect(progress.follow("r")?.direct).toBe("waiting");
  takeBack();
  expect(progress.follow("r")?.direct).toBe("rejected");
  expect(events.map(event => event.type === "review-progress" ? event.progress.direct : "")).toEqual(["waiting", "rejected", "waiting", "rejected"]);
  progress.destroy();
  editor.destroy();
});

it("tells nothing about a request the document knows nothing of", () => {
  const editor = createDocumentFixture();
  const progress = createDocumentReviewProgress(editor, undefined, () => undefined);
  expect(progress.follow("other")).toBeUndefined();
  progress.destroy();
  editor.destroy();
});
