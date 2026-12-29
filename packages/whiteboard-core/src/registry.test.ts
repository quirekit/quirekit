import { expect, it } from "vitest";
import { Extension, installExtensions } from "./index";

it("isolates configured child options and storage, installs dependencies first and disposes once", () => {
  const events: string[] = [];
  const base = Extension.create({
    name: "base",
    addOptions: () => ({ step: 1 }),
    addStorage: () => ({ count: 0 }),
    onCreate() {
      this.storage.count += this.options.step;
      events.push("+" + this.storage.count);
    },
    onDestroy() {
      events.push("-" + this.storage.count);
    }
  });
  const child = base.configure({ step: 3 }).extend({
    name: "child",
    requires: ["base"],
    addOptions() {
      return { step: this.parent!().step * 2 };
    }
  });
  const set = [Extension.create({ name: "kit", addExtensions: () => [child, base] })];
  for (let i = 0; i < 2; i++) {
    const registry = installExtensions(set);
    registry.start();
    registry.destroy();
    registry.destroy();
  }
  expect(events).toEqual(["+1", "+6", "-6", "-1", "+1", "+6", "-6", "-1"]);
});
it("rejects dependency cycles, missing dependencies and collisions before hooks run", () => {
  const a = Extension.create({ name: "a", requires: ["b"] });
  const b = Extension.create({ name: "b", requires: ["a"] });
  expect(() => installExtensions([a, b])).toThrow(/cycle/);
  expect(() => installExtensions([a])).toThrow(/missing/);
  expect(() => installExtensions([a, a])).toThrow(/duplicate/);
  const one = Extension.create({ name: "one", addCommands: () => ({ test: () => false as const }) });
  expect(() => installExtensions([one, one.extend({ name: "two" })])).toThrow(/duplicate/);
});
it("snapshots writing cells per installation and refuses unusable bounds", () => {
  const cell = { x: -15, y: 0, width: 30, height: 30 };
  const sheet = Extension.create({ name: "sheet", addWritingAreas: () => ({ first: cell }) });
  const registry = installExtensions([sheet]);
  cell.width = 0;
  expect(registry.addWritingAreas.get("first")?.width).toBe(30);
  expect(() => installExtensions([sheet])).toThrow(/writing area: first/);
  cell.width = Infinity;
  expect(() => installExtensions([sheet])).toThrow(/writing area: first/);
  registry.destroy();
});
it("unwinds failed startup in reverse order", () => {
  const closed: string[] = [];
  const base = Extension.create({
    name: "a",
    onDestroy() {
      closed.push(this.name);
    }
  });
  const broken = base.extend({
    name: "b",
    onCreate() {
      throw new Error("broken");
    }
  });
  expect(() => installExtensions([base, broken]).start()).toThrow("broken");
  expect(closed).toEqual(["b", "a"]);
});
