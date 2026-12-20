import { expect, it } from "vitest";
import {
  addBlankSlide, createPresentation, getGroupChildren, getShapeKind, getShapeText, getSlideShapes, getSlides, loadPresentation,
  MermaidSyntaxError, prepareSlideMermaid, savePresentation, setShapeText,
} from "@quirekit/office-kit-pptx";

const bounds = { x: 60, y: 60, width: 960, height: 540 };

it("prepares once and creates independent, editable objects for each insertion", async () => {
  const draw = prepareSlideMermaid({ ...bounds, source: "flowchart LR\r\nA[Order] --> B[Pay]" });
  const deck = createPresentation();
  addBlankSlide(deck);
  addBlankSlide(deck);
  const [first, second] = getSlides(deck);
  draw(first!);
  draw(second!);
  setShapeText(getSlideShapes(first!)[0]!, "Invoice");
  const copy = await loadPresentation(await savePresentation(deck));
  expect(getSlides(copy).map(slide => getShapeText(getSlideShapes(slide)[0]!))).toEqual(["Invoice", "Order"]);
});

it("scopes a scalable state diagram to just this insertion", async () => {
  const deck = createPresentation();
  addBlankSlide(deck);
  const slide = getSlides(deck)[0]!;
  prepareSlideMermaid({ ...bounds, source: "flowchart LR; Keep" })(slide);
  prepareSlideMermaid({ ...bounds, group: true, source: "stateDiagram-v2\nA --> B\nB --> A" })(slide);
  const reopened = await loadPresentation(await savePresentation(deck));
  const shapes = getSlideShapes(getSlides(reopened)[0]!);
  // The reader exposes the group and its descendants in paint order.
  expect(shapes.filter(shape => getShapeKind(shape) === "group")).toHaveLength(1);
  expect(getShapeText(shapes[0]!)).toBe("Keep");
  const members = getGroupChildren(shapes[1]!);
  expect(members.map(member => getShapeText(member))).toEqual(expect.arrayContaining(["A", "B"]));
  expect(members).toHaveLength(8);
  expect(shapes).toHaveLength(members.length + 2);
});

it("rejects invalid source and late layout failures before taking a slide", () => {
  for (const source of ["", "flowchart LR\nA --> B\u0000", "flowchart LR\nA --> A",
    "sequenceDiagram\nA->>B: Request\nB-->>A: " + "a".repeat(500), "gantt\nA:2026-02-29,1d"]) {
    expect(() => prepareSlideMermaid({ ...bounds, source })).toThrow(MermaidSyntaxError);
  }
  expect(() => prepareSlideMermaid({ ...bounds, width: NaN, source: 'pie\n"A":1' })).toThrow(MermaidSyntaxError);
});
