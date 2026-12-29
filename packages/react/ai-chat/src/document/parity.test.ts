import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** @param entry - Repository source root relative to this contract. @returns Live adapter sources, excluding tests. */
function source(entry: string): string {
  const root = fileURLToPath(new URL(entry, import.meta.url));
  return readdirSync(root, { recursive: true, encoding: "utf8" }).filter(file => /\.(?:vue|tsx?)$/.test(file) && !file.includes(".test."))
    .map(file => readFileSync(join(root, file), "utf8")).join("\n");
}

/** @param content - Adapter sources. @param pattern - A contract owned by the shared session. @returns Unique uses. */
function uses(content: string, pattern: RegExp) {
  return new Set([...content.matchAll(pattern)].map(match => match[1]!));
}

describe("Vue and React chat adapters", () => {
  const vue = source("../../../../ai/chat/src/vue/");
  const react = source("../");
  it("connects the same controller operations and named transcript parts", () => {
    for (const pattern of [/\bcontroller(?:\.value)?\??\.(\w+)/g, /\bpart\.name\s*===\s*["']([\w-]+)["']/g]) {
      expect(uses(react, pattern)).toEqual(uses(vue, pattern));
    }
  });
  it("shares model choices, search composition and virtual focus navigation", () => {
    const picker = readFileSync(new URL("../../../../ai/chat/src/vue/model-select.vue", import.meta.url), "utf8");
    const component = readFileSync(new URL("./models.tsx", import.meta.url), "utf8");
    for (const pattern of [/<(Quire(?!Kit)[A-Z]\w+)(?=[\s/>])/g,
      /\b(chatModelChoices|createChatModelSearch|modelFor|levelFor|handleKeydown|filter\.(?:input|begin|finish|accepts))\b/g]) {
      const expected = uses(picker, pattern);
      expect(expected.size).toBeGreaterThan(0);
      expect(uses(component, pattern)).toEqual(expected);
    }
  });
  it("uses the same chat controls and shared style selectors", () => {
    for (const pattern of [/<(Quire(?!Kit)[A-Z]\w+)(?=[\s/>])/g, /\b(qk-ai-[\w-]+)/g]) {
      const expected = uses(vue, pattern);
      const actual = uses(react, pattern);
      expect([...expected].filter(name => !actual.has(name))).toEqual([]);
    }
  });
  it("retains and releases the same phone surface lifecycle", () => {
    for (const host of [vue, react]) {
      expect(host).toContain("watchChatSlot(");
      expect(host).toContain("activateChatPhone(");
      expect(host).toContain("useQuireOverlayHost(");
    }
  });
});
