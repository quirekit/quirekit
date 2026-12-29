import { expect, expectTypeOf, it } from "vitest";
import {
  Extension,
  installExtensions,
  type ExtensionCalls,
  type State,
  type Intent,
  type BrushKeys,
  type TaskCalls,
  type TaskContext
} from "./index";

it("infers configured commands, tasks and brushes when hooks use the instance", () => {
  const base = Extension.create({
    name: "marker",
    addOptions() {
      return { color: "red" };
    },
    addStorage() {
      return { note: this.options.color };
    },
    addCommands() {
      return {
        mark: ({ selection }: State, width: number): Intent | false =>
          selection.length
            ? { upsert: selection.map((item) => ({ ...item, strokeColor: this.options.color, strokeWidth: width })) }
            : false
      };
    },
    addTasks() {
      return { caption: async ({ pageId }: TaskContext) => pageId + this.storage.note };
    },
    addBrushes() {
      return { marker: { color: this.options.color, defaultWidth: 4, version: 1, build: () => ({ rings: [] }) } };
    }
  }).configure({ color: "green" });
  type Installed = [typeof base];
  expectTypeOf<ExtensionCalls<Installed>["mark"]>().toEqualTypeOf<(width: number) => boolean>();
  expectTypeOf<BrushKeys<Installed>>().toEqualTypeOf<"marker">();
  expectTypeOf<ReturnType<TaskCalls<Installed>["caption"]>>().toEqualTypeOf<Promise<string>>();
  const child = base.extend({
    addCommands() {
      return { ...this.parent!(), clear: (): Intent => ({ select: [] }) };
    }
  });
  expectTypeOf<keyof ExtensionCalls<[typeof child]>>().toEqualTypeOf<"clear" | "mark">();
  const registry = installExtensions([child]);
  expect(registry.addBrushes.get("marker")?.color).toBe("green");
  expect([...registry.addCommands.keys()]).toEqual(["mark", "clear"]);
  registry.destroy();
});
