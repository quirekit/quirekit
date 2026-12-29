import { expect, it } from "vitest";
import { createCommandPort, Extension, installExtensions, type CommandHost } from "./index";

it("dispatches once, rejects reentrant operations and keeps actions out of a chain", () => {
  const records: string[] = [];
  let available = true;
  const host: CommandHost = {
    edits: ["move", "copy"],
    actions: ["undo"],
    available: () => available,
    action(name) {
      records.push(name);
      return true;
    },
    commit(batch, check) {
      if (!check) records.push(batch.map(([name]) => name).join(","));
      expect(port.commands.undo!()).toBe(false);
      return true;
    }
  };
  const port = createCommandPort(host);
  expect(port.hasCommand("move")).toBe(true);
  expect(port.hasCommand("toString")).toBe(false);
  expect(port.can().move!(1)).toBe(true);
  expect(records).toEqual([]);
  const chain = port.chain() as Record<"copy" | "move" | "run", () => unknown>;
  expect("undo" in chain).toBe(false);
  expect(chain.copy()).toBe(chain);
  chain.move();
  expect(chain.run()).toBe(true);
  expect(chain.run()).toBe(false);
  expect(records).toEqual(["copy,move"]);
  available = false;
  expect(port.commands.undo!()).toBe(false);
  expect(() => createCommandPort({ ...host, edits: ["undo"] })).toThrow(/reserved/);
});

it("binds extension event hooks only for the registered workspace lifetime", () => {
  const events: string[] = [];
  const registry = installExtensions([
    Extension.create({
      name: "listener",
      onStrokeStart(e) {
        events.push(this.name + e.pageId);
      },
      onStrokeEnd(e) {
        events.push(e.cancelled ? "cancel" : "commit");
      },
      onToolUpdate(e) {
        events.push(e.tool + "/" + e.brush);
      },
      onSelectionUpdate(e) {
        events.push(e.ids.join(","));
      },
      onTransaction(e) {
        events.push(String(e.sequence));
      }
    })
  ]);
  registry.start();
  const unsubscribe = registry.on("selectionUpdate", () => events.push("temporary"));
  unsubscribe();
  registry.emit("strokeStart", { pageId: "A", at: 0 });
  registry.emit("toolUpdate", { tool: "arrow", brush: "pen" });
  registry.emit("selectionUpdate", { pageId: "A", ids: ["a", "b"] });
  registry.emit("transaction", {
    pageId: "A",
    sequence: 1,
    read() {
      throw new Error("unrequested snapshot");
    }
  });
  registry.emit("strokeEnd", { pageId: "A", at: 1, cancelled: false });
  registry.destroy();
  registry.emit("strokeStart", { pageId: "B", at: 2 });
  expect(events).toEqual(["listenerA", "arrow/pen", "a,b", "1", "commit"]);
});
