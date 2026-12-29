import { describe, expect, it } from "vitest";
import { conversationRename, groupConversations } from "./groups";

/** @param id - Id. @param title - Title. @param updatedAt - Change time. @param pinned - Pinned. @returns A summary. */
const item = (id: string, title: string, updatedAt: number, pinned = false) => ({ id, documentKey: "d", title, pinned, createdAt: updatedAt, updatedAt });

describe("groupConversations", () => {
  const now = new Date(2026, 10, 28, 15).getTime();
  const list = [item("p", "课件拆页", new Date(2026, 10, 1).getTime(), true), item("t", "加动画", new Date(2026, 10, 28, 9).getTime()), item("e", "Restyle", new Date(2026, 10, 27, 23).getTime())];

  it("puts pinned first, then today, then earlier, and leaves out empty groups", () => {
    expect(groupConversations(list, "", now).map(group => [group.id, group.items.map(entry => entry.id)])).toEqual([["pinned", ["p"]], ["today", ["t"]], ["earlier", ["e"]]]);
  });

  it("filters titles ignoring case", () => {
    expect(groupConversations(list, "restyle", now).map(group => group.id)).toEqual(["earlier"]);
    expect(groupConversations(list, "无此对话", now)).toEqual([]);
  });
});

it("renames only an existing conversation of this document with a changed, nonempty title", () => {
  const items = [item("a", "Original", 10)];
  expect(conversationRename(items, "a", "  Changed  ")).toBe("Changed");
  expect(conversationRename(items, "a", " Original ")).toBeUndefined();
  expect(conversationRename(items, "a", "   ")).toBeUndefined();
  expect(conversationRename(items, "foreign", "Changed")).toBeUndefined();
});
