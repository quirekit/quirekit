import { describe, expect, it } from "vitest";
import { mergeOptions } from "./options";
import { hook } from "./fields";
import { resolveOptions } from "./resolve";

describe("shared authoring primitives", () => {
  it("merges fresh records, replaces arrays and preserves opaque service handles", () => {
    const service = new Date(0);
    const defaults = { nested: { left: 1, right: 2 }, items: [1, 2], service };
    const options = mergeOptions(defaults, { nested: { left: 5 }, items: [3] });
    options.nested.right = 9;
    expect(defaults.nested).toEqual({ left: 1, right: 2 });
    expect(options.items).toEqual([3]);
    expect(options.service).toBe(service);
    expect(() => mergeOptions({}, JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow(/invalid-option-key/);
  });

  it("evaluates inherited hooks in the final configured context", () => {
    const base = { config: { addOptions: () => ({ scale: 2 }),
      label(this: { name: string; options: { scale: number } }) { return `${this.name}:${this.options.scale}`; } } };
    const configured = { config: {}, parent: base, options: { scale: 3 } };
    const derived = { config: { label(this: { parent: () => string }) { return `${this.parent()}!`; } }, parent: configured };
    const context = { name: "derived", options: resolveOptions(derived, { name: "derived" }) };
    expect(hook(derived, "label", context)?.()).toBe("derived:3!");
  });
});
