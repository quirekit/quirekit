// @vitest-environment happy-dom
import { StrictMode, act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireTreeView, QuireTreeSelect, QuireCascader, QuireTransfer, QuireCombobox } from "../src/collections";
import { QuireLocaleProvider } from "../src/providers/context";

const nodes = [{ id: "team", label: "Team", children: [
  { id: "a", label: "Ada" }, { id: "b", label: "Bob", disabled: true }, { id: "c", label: "Cathy" }
] }];
const items = [{ value: "a", label: "Ada", keywords: ["engineer"], group: "Development" },
  { value: "b", label: "Bob", disabled: true }, { value: "c", label: "Cathy", group: "Development" }];

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

/** @param children - Current selection control. @returns Owning form. */
async function render(children: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en"><form>{children}</form></QuireLocaleProvider></StrictMode>));
  return host.querySelector("form")!;
}

/** @param selector - Required interactive element. @returns Mounted element. */
function get<T extends HTMLElement = HTMLElement>(selector: string) {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error("Missing " + selector);
  return element;
}

/** @param selector - Action to click. */
async function click(selector: string) {
  await act(async () => { get(selector).click(); await new Promise(resolve => setTimeout(resolve, 10)); });
}

/** @param selector - Keyboard target. @param key - Gesture to send. */
async function press(selector: string, key: string) {
  await act(async () => {
    const target = get(selector);
    target.focus();
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    await new Promise(resolve => setTimeout(resolve, 10));
  });
}

/** @param selector - Search input. @param value - Replacement draft. */
async function type(selector: string, value: string) {
  await act(async () => {
    const target = get<HTMLInputElement>(selector);
    target.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(target, value);
    target.dispatchEvent(new InputEvent("input", { bubbles: true, data: value, inputType: "insertText" }));
    await new Promise(resolve => setTimeout(resolve, 10));
  });
}

test("tree activation repeats independently of selection, disclosure and embedded controls", async () => {
  const activate = vi.fn();
  await render(<QuireTreeView label="Teams" nodes={nodes} selectedValue={["team"]} onNodeActivate={activate}
    renderItem={({ node }) => <button type="button">{node.label}</button>} />);
  expect(host.querySelector('[role="treeitem"][data-value="team"]')?.getAttribute("aria-label")).toBe("Team");
  expect(host.querySelector('[data-part="branch-control"]')?.getAttribute("aria-label")).toBe("Team");
  await click('[data-part="branch-text"]');
  await click('[data-part="branch-text"]');
  await click('[data-part="branch-trigger"]');
  await click('[data-part="item"] button');
  expect(activate).toHaveBeenCalledTimes(2);
  await press('[data-part="branch-control"]', "Enter");
  expect(activate).toHaveBeenCalledTimes(3);
  expect(activate).toHaveBeenLastCalledWith(nodes[0]);
});

test("only enabled descendants cascade and Space controls the checkbox", async () => {
  const change = vi.fn();
  await render(<QuireTreeView label="Teams" nodes={nodes} checkable defaultExpandedValue={["team"]} onCheckedValueChange={change} />);
  const group = '[data-part="branch-control"] [role="checkbox"]';
  await click(group);
  expect(change).toHaveBeenLastCalledWith(["a", "c"]);
  expect(get(group).getAttribute("aria-checked")).toBe("true");
  await press('[data-part="item"][data-value="a"]', " ");
  expect(change).toHaveBeenLastCalledWith(["c"]);
  expect(get(group).getAttribute("aria-checked")).toBe("mixed");
});

test("tree loads an unloaded branch asynchronously", async () => {
  const load = vi.fn(async () => nodes[0]!.children);
  await render(<QuireTreeView label="Teams" nodes={[{ id: "team", label: "Team", childrenCount: 3 }]} loadChildren={load} />);
  await click('[data-part="branch-trigger"]');
  expect(load).toHaveBeenCalledOnce();
  expect(get('[data-part="item"][data-value="a"]').textContent).toContain("Ada");
});

test("tree selector retains disabled and unknown members during bulk actions and full-path search", async () => {
  const form = await render(<QuireTreeSelect label="Teams" nodes={nodes} selectionMode="multiple" portalled={false}
    defaultOpen defaultExpandedValue={["team"]} name="members" required defaultValue={["b", "missing"]} />);
  await click('[data-part="branch-control"] [role="checkbox"]');
  expect(new FormData(form).getAll("members")).toEqual(["a", "c", "b", "missing"]);
  await type(".qk-hierarchy-picker__search input", "ada team");
  expect(form.querySelectorAll('[role="option"]')).toHaveLength(1);
  await click('[role="option"]');
  expect(new FormData(form).getAll("members")).toEqual(["c", "b", "missing"]);
  await click(".qk-hierarchy-picker__clear");
  expect(new FormData(form).getAll("members")).toEqual([]);
  expect(form.checkValidity()).toBe(false);
  await act(async () => { form.reset(); });
  expect(new FormData(form).getAll("members")).toEqual(["b", "missing"]);
});

test("cascader expands branches but only submits a full, enabled path", async () => {
  const form = await render(<QuireCascader label="Team" nodes={nodes} defaultOpen portalled={false} name="path" />);
  await click('[data-cascader-level="0"] [role="option"]');
  expect(new FormData(form).getAll("path")).toEqual([]);
  await click('[data-cascader-level="1"] [data-value="b"]');
  expect(new FormData(form).getAll("path")).toEqual([]);
  await click('[data-cascader-level="1"] [data-value="a"]');
  expect(new FormData(form).getAll("path")).toEqual(["team", "a"]);
  expect(get(".qk-hierarchy-picker__value").textContent).toBe("Team / Ada");
});

test("transfer keeps temporary selection private and preserves missing and locked target keys", async () => {
  const change = vi.fn();
  const form = await render(<QuireTransfer label="People" items={items} defaultValue={["missing", "b"]} name="people" onChange={change} />);
  await click('[data-transfer-side="source"] [role="option"]');
  expect(new FormData(form).getAll("people")).toEqual(["missing", "b"]);
  await click(".qk-transfer__actions button");
  expect(change).toHaveBeenCalledWith({ direction: "target", keys: ["a"], value: ["missing", "b", "a"] });
  expect(new FormData(form).getAll("people")).toEqual(["missing", "b", "a"]);
  await click('[data-transfer-side="target"] input[type="checkbox"]');
  await click(".qk-transfer__actions button:last-child");
  expect(change).toHaveBeenLastCalledWith({ direction: "source", keys: ["a"], value: ["missing", "b"] });
});

test("transfer supports required validation, cancelable reset and controlled read-only inspection", async () => {
  const form = await render(<QuireTransfer items={items} required name="people" />);
  expect(form.checkValidity()).toBe(false);
  await click('[data-transfer-side="source"] input[type="checkbox"]');
  await click(".qk-transfer__actions button");
  expect(form.checkValidity()).toBe(true);
  form.addEventListener("reset", event => event.preventDefault(), { once: true });
  await act(async () => { form.reset(); });
  expect(new FormData(form).getAll("people")).toEqual(["a", "c"]);
  await act(async () => { form.reset(); });
  expect(new FormData(form).getAll("people")).toEqual([]);
  await render(<QuireTransfer items={items} value={["a"]} readOnly name="people" />);
  await click('[data-transfer-side="source"] input[type="checkbox"]');
  expect(get<HTMLButtonElement>(".qk-transfer__actions button").disabled).toBe(true);
});

test("combobox requires a committed id and searches synonyms before keyboard selection", async () => {
  const form = await render(<QuireCombobox label="Person" items={items} name="person" required portalled={false} />);
  expect(form.querySelector('[role="option"]')).toBeNull();
  await type('[role="combobox"]', "engineer");
  expect(form.querySelectorAll('[role="option"]')).toHaveLength(1);
  expect(form.checkValidity()).toBe(false);
  await press('[role="combobox"]', "Enter");
  expect(new FormData(form).get("person")).toBe("a");
  expect(get<HTMLInputElement>('[role="combobox"]').value).toBe("Ada");
  expect(form.checkValidity()).toBe(true);
  await click(".qk-combobox__clear-trigger");
  expect(new FormData(form).get("person")).toBe("");
  expect(form.checkValidity()).toBe(false);
});

test("combobox supports custom values, form reset and independent controlled text", async () => {
  const form = await render(<QuireCombobox label="Person" items={items} name="person" defaultValue="a" allowCustomValue />);
  await type('[role="combobox"]', "Custom");
  await click('[role="option"]');
  expect(new FormData(form).get("person")).toBe("Custom");
  await act(async () => { form.reset(); });
  expect(new FormData(form).get("person")).toBe("a");
  expect(get<HTMLInputElement>('[role="combobox"]').value).toBe("Ada");
  await render(<QuireCombobox label="Person" items={items} name="person" value="c" inputValue="Pinned" readOnly />);
  expect(get<HTMLInputElement>('[role="combobox"]').value).toBe("Pinned");
  expect(new FormData(form).get("person")).toBe("c");
  await render(<QuireCombobox label="Person" items={items} name="person" value="c" disabled />);
  expect(new FormData(form).has("person")).toBe(false);
});

test("late combobox labels update an identifier but never erase an active search", async () => {
  await render(<QuireCombobox label="Person" items={[]} value="a" />);
  await render(<QuireCombobox label="Person" items={items} value="a" />);
  expect(get<HTMLInputElement>('[role="combobox"]').value).toBe("Ada");
  await type('[role="combobox"]', "query");
  await render(<QuireCombobox label="Person" items={[{ value: "a", label: "Ann" }]} value="a" />);
  expect(get<HTMLInputElement>('[role="combobox"]').value).toBe("query");
});

test("form association follows an owner mounted late, canceled resets and a replacement node", async () => {
  await act(() => root.render(<>
    <QuireCombobox label="Person" items={items} form="external" defaultValue="a" name="person" />
    <QuireCascader label="Path" nodes={nodes} form="external" defaultValue={["team", "a"]} name="path" />
  </>));
  for (let i = 0; i < 2; i++) {
    const form = document.createElement("form");
    form.id = "external";
    host.append(form);
    await click(".qk-combobox__clear-trigger");
    await click(".qk-hierarchy-picker__clear");
    expect(new FormData(form).getAll("path")).toEqual([]);
    form.addEventListener("reset", event => event.preventDefault(), { once: true });
    await act(async () => { form.reset(); });
    expect(new FormData(form).get("person")).toBe("");
    await act(async () => { form.reset(); });
    expect(get<HTMLInputElement>('[role="combobox"]').value).toBe("Ada");
    expect(new FormData(form).get("person")).toBe("a");
    expect(new FormData(form).getAll("path")).toEqual(["team", "a"]);
    form.remove();
  }
});

test("controlled combobox rejection restores the committed label after closing", async () => {
  const onValueChange = vi.fn();
  const form = await render(<QuireCombobox label="Person" items={items} name="person" value="a" defaultOpen
    onValueChange={onValueChange} />);
  const labels = Array.from(document.querySelectorAll(".qk-combobox__item-label"), node => node.textContent);
  expect(labels).toEqual(["Ada", "Cathy", "Bob"]);
  await click('[role="option"][data-value="c"]');
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith("c");
  expect(new FormData(form).get("person")).toBe("a");
  expect(get<HTMLInputElement>('[role="combobox"]').value).toBe("Ada");
});

test("cascader arrow navigation explores branches without submitting partial paths", async () => {
  const form = await render(<QuireCascader nodes={nodes} label="Team" name="path" defaultOpen portalled={false} />);
  const first = '[data-cascader-level="0"] [role="listbox"]';
  const child = '[data-cascader-level="1"] [role="listbox"]';
  await press(first, "Home");
  await press(first, "ArrowRight");
  expect(document.activeElement).toBe(get(child));
  expect(new FormData(form).getAll("path")).toEqual([]);
  await press(child, "ArrowLeft");
  expect(document.activeElement).toBe(get(first));
  expect(host.querySelector(child)).toBeNull();
});

test("a temporary cascader search leaves the currently explored branch intact", async () => {
  const form = await render(<QuireCascader nodes={nodes} label="Team" name="path" defaultOpen portalled={false} />);
  await click('[data-cascader-level="0"] [role="option"]');
  await type(".qk-hierarchy-picker__search input", "ada team");
  expect(form.querySelectorAll('[role="option"]')).toHaveLength(1);
  await type(".qk-hierarchy-picker__search input", "");
  expect(form.querySelectorAll('[data-cascader-level="1"] [role="option"]')).toHaveLength(3);
  expect(new FormData(form).has("path")).toBe(false);
});

test("cascader opens a saved path as columns of one panel", async () => {
  await render(<QuireCascader nodes={nodes} label="Team" defaultValue={["team", "a"]} portalled={false} />);
  await click(".qk-hierarchy-picker__trigger");
  expect(document.querySelectorAll(".qk-cascader__columns > [data-cascader-level]")).toHaveLength(2);
  expect(get('[data-cascader-level="0"] [data-value="team"]').hasAttribute("data-selected")).toBe(true);
  expect(get('[data-cascader-level="1"] [data-value="a"] .qk-cascader__check')).toBeTruthy();
});

test("cascader shows one level with a return action on phones", async () => {
  vi.spyOn(window, "matchMedia").mockImplementation(media => ({
    matches: false, media, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: () => true
  }));
  const form = await render(<QuireCascader nodes={nodes} label="Team" name="path" portalled={false} />);
  await click(".qk-hierarchy-picker__trigger");
  expect(document.querySelector(".qk-cascader__back")).toBeNull();
  await click('[data-cascader-level="0"] [role="option"]');
  expect(document.querySelectorAll("[data-cascader-level]")).toHaveLength(1);
  expect(document.activeElement).toBe(get('[data-cascader-level="1"] [role="listbox"]'));
  await click(".qk-cascader__back");
  expect(document.activeElement).toBe(get('[data-cascader-level="0"] [role="listbox"]'));
  await click('[data-cascader-level="0"] [role="option"]');
  await click('[data-cascader-level="1"] [data-value="a"]');
  expect(new FormData(form).getAll("path")).toEqual(["team", "a"]);
  vi.restoreAllMocks();
});

test("reset of a form replaced during the event cannot mutate its successor", async () => {
  await act(() => root.render(<QuireCombobox label="Person" items={items} form="external" defaultValue="a" name="person" />));
  const first = document.createElement("form");
  const replacement = document.createElement("form");
  first.id = replacement.id = "external";
  host.append(first);
  await click(".qk-combobox__clear-trigger");
  first.addEventListener("reset", () => first.replaceWith(replacement), { once: true });
  await act(async () => { first.reset(); });
  expect(new FormData(replacement).get("person")).toBe("");
  await act(async () => { replacement.reset(); });
  expect(new FormData(replacement).get("person")).toBe("a");
});
