import { expect, it } from "vitest";
import { createWhiteboardDocument, parseWhiteboard, serializeWhiteboard } from "./document";
import { readWhiteboardScene } from "./validation";

const board = createWhiteboardDocument("web");
const frame = { id: "page", type: "embeddable", x: 50, y: 20, width: 320, height: 220 };

it("roundtrips a passive web card including unfinished empty frames", () => {
  for (const link of ["https://docs.example.com/a?text=x#anchor", "http://example.org", null]) {
    const scene = { ...board.scene, elements: [{ ...frame, link }] };
    expect(parseWhiteboard(serializeWhiteboard({ ...board, scene })).scene).toEqual(scene);
  }
});

it("rejects executable frames, credentials and non-web sources on import", () => {
  for (const link of ["javascript:alert(1)", "//example.org", "https://user:pass@example.org", "https://x/a\n", "data:text/html,Hello", "https://example.org/" + "a".repeat(4096), 42])
    expect(() => readWhiteboardScene({ ...board.scene, elements: [{ ...frame, link }] })).toThrow();
  expect(() => readWhiteboardScene({ ...board.scene, elements: [{ ...frame, type: "iframe", link: "https://example.org" }] })).toThrow();
});
