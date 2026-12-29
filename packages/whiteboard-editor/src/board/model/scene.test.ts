import { expect, it } from "vitest";
import { hit, scenePoint, zoomAt } from "./geometry";
import { createItem, connect, duplicate, transform, withLabel } from "./objects";
import { updateScene } from "./scene";
import { createWhiteboardDocument, whiteboardNoteTape } from "@quirekit/whiteboard";

it("preserves the pointer anchor and picks a reversed stroke at any zoom", () => {
  const camera = { x: -140, y: 70, k: 0.6 },
    pointer = { x: 250, y: 400 };
  expect(scenePoint(zoomAt(camera, pointer, 2), pointer)).toEqual(scenePoint(camera, pointer));
  const pen = createItem("freedraw", pointer);
  pen.points = [
    [0, 0],
    [-60, 80]
  ];
  expect(hit(pen, { x: 220, y: 440 }, 3)).toBe(true);
  expect(hit(pen, { x: 220, y: 400 }, 3)).toBe(false);
});

it("moves bound text, updates connectors and remaps both ends of a copy", () => {
  const a = createItem("note", { x: 0, y: 0 }),
    b = createItem("ellipse", { x: 480, y: 0 });
  const arrow = connect(createItem("arrow", a), a, b);
  const scene = updateScene(createWhiteboardDocument("id").scene, [...withLabel(a, "Hello"), b, arrow]);
  const next = updateScene(scene, [transform(a, { x: 32, y: 15 })]);
  expect(next.elements[1]!.x).toBeCloseTo(Number(scene.elements[1]!.x) + 32);
  expect(next.elements[3]!.x).toBeGreaterThan(Number(scene.elements[3]!.x));
  const copy = duplicate(next.elements, { x: 48, y: 48 });
  expect(copy[3]!.startBinding).toMatchObject({ elementId: copy[0]!.id });
  expect(copy[1]!.containerId).toBe(copy[0]!.id);
  expect(copy[0]!.id).not.toBe(a.id);
  expect(updateScene(next, [], new Set([a.id])).elements.at(-1)!.startBinding).toBeNull();
});

it("grows edited paper downwards with room for tape, without scaling the decoration", () => {
  const paper = {...createItem("note",{x:10,y:40}), groupIds:["note"]};
  const [, label] = withLabel(paper,"想法");
  const tape = whiteboardNoteTape(paper,"strip");
  const initial = updateScene(createWhiteboardDocument("id").scene,[paper,label,tape]);
  const grown = updateScene(initial,[{...label, originalText:"春\n夏\n秋\n冬\n春\n夏", fontSize:36}]);
  const [sheet, text, strip] = grown.elements;
  expect(sheet!.y).toBe(40);
  expect(sheet!.height).toBeGreaterThan(paper.height);
  expect(text!.y).toBeGreaterThan(strip!.y + strip!.height);
  expect(text!.y + text!.height).toBeLessThan(sheet!.y + sheet!.height);
  expect(strip!.height).toBe(tape.height);
  expect(initial.elements[0]!.height).toBe(paper.height);
});

it("keeps a diamond's caption off the slanted border and gives vertical connectors readable rows", () => {
  const diamond = createItem("diamond",{x:100,y:100});
  const line = { ...createItem("arrow",{x:400,y:100}), width:0, height:144, points:[[0,0],[0,144]] };
  const scene = updateScene(createWhiteboardDocument("id").scene, [
    ...withLabel(diamond,"审核人员是否同意本次需求？"), ...withLabel(line,"产品负责人审核通过")
  ]);
  const [shape, caption, , label] = scene.elements;
  expect(caption!.width/shape!.width + caption!.height/shape!.height).toBeLessThan(1);
  expect(String(caption!.text)).not.toMatch(/\n？$/u);
  expect(String(label!.text).split("\n")).toHaveLength(2);
  expect(label!.height).toBeLessThan(90);
});

it("attaches later additions to a frame and detaches content moved out of it", () => {
  const frame = createItem("frame",{x:10,y:10}), item = createItem("rectangle",{x:60,y:60});
  const first = updateScene(createWhiteboardDocument("id").scene,[frame]);
  const second = updateScene(first,withLabel(item,"标题"));
  expect(second.elements.slice(1).map(e => e.frameId)).toEqual([frame.id,frame.id]);
  const moved = updateScene(second,[transform(second.elements[1]!,{x:600,y:0})]);
  expect(moved.elements.slice(1).map(e => e.frameId)).toEqual([null,null]);
  expect(second.elements[1]!.frameId).toBe(frame.id);
});
