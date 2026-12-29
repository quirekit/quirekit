import { expect, it, vi } from "vitest";
import { chatModelChoices, createChatModelSearch } from "./model";

it("accepts only choices still present in the enabled model list", () => {
  const props = {
    locale: "en", modelValue: "one", pinned: ["one"], disabled: false, thinkingLevel: "off",
    models: [
      { id: "one", provider: "Sample", label: "First", capabilities: { vision: false } },
      { id: "two", provider: "Sample", label: "Second", capabilities: { vision: false } },
    ]
  } as const;
  const current = chatModelChoices(props, "");
  const favorite = current.modelItems[0]!.key;
  expect(current.modelFor(favorite)).toBe("one");
  expect(current.levelFor("max")).toBe("max");
  expect(current.levelFor("unknown")).toBeUndefined();
  expect(chatModelChoices(props, "second").modelFor(favorite)).toBeUndefined();
  const locked = chatModelChoices({ ...props, disabled: true }, "");
  expect(locked.modelFor(favorite)).toBeUndefined();
  expect(locked.levelFor("high")).toBeUndefined();
});

it("keeps candidate text out of the search and rejects composition keys until commit", () => {
  const draft = vi.fn(), query = vi.fn();
  const search = createChatModelSearch(draft, query);
  const enter = { key: "Enter", keyCode: 13, isComposing: false } as KeyboardEvent;
  search.begin();
  search.input("zh");
  expect(draft).toHaveBeenCalledWith("zh");
  expect(query).not.toHaveBeenCalled();
  expect(search.accepts(enter)).toBe(false);
  search.finish("中");
  expect(query).toHaveBeenCalledExactlyOnceWith("中");
  expect(search.accepts(enter)).toBe(true);
  expect(search.accepts({ ...enter, keyCode: 229 })).toBe(false);
  expect(search.accepts({ ...enter, isComposing: true })).toBe(false);
});
