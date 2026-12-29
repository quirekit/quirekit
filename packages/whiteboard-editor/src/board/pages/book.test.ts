import { describe, it, expect } from "vitest";
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { validated } from "../model/scene";
import { PageBook } from "./book";

describe("page history", () => {
  it("preserves legacy shape, returns to the edited page across navigation and saves the full draft", () => {
    const scene = validated(createWhiteboardDocument("demo").scene);
    const book = new PageBook(scene);
    book.change("remove");
    expect(book.source()).toBe(scene);
    book.change("add");
    const second = book.current.id;
    const edit = { ...book.current.scene, source: "drawing" };
    book.edit(edit);
    book.go(0);
    expect(book.past.length).toBe(2);
    book.history(false);
    expect(book.current.id).toBe(second);
    book.go(0);
    book.history(true);
    expect(book.current.scene).toBe(edit);
    expect(book.source({ ...edit, source: "typing" }).quirekitPages?.rest[0]?.scene.source).toBe("typing");
    book.change("rename", " Slide ");
    book.change("duplicate", "Slide copy");
    expect(book.current.id).not.toBe(second);
    expect(book.current.scene).not.toBe(edit);
    book.change("left");
    book.change("left");
    const restored = new PageBook(validated(JSON.parse(JSON.stringify(book.source()))));
    expect(restored.state.pages.map(p => p.title)).toEqual(["Slide copy", "", "Slide"]);
    expect(restored.current.scene).toEqual(edit);
    restored.change("remove");
    expect(restored.current.scene).toEqual(scene);
    restored.history(false);
    expect(restored.current.title).toBe("Slide copy");
  });
});
