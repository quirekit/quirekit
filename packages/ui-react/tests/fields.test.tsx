// @vitest-environment happy-dom
import { StrictMode, act, createRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  QuireCheckbox, QuireCheckboxGroup, QuireField, QuireFieldset, QuireInput, QuireRadioGroup, QuireSegmented,
  QuireSwitch, QuireTextarea, QuireToggleGroup, QuireEditable, QuireInputNumber, QuireInputNumberUnit,
  QuirePinInput, QuireRating, QuireSlider, QuireTagsInput
} from "../src/fields";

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

/** @param children - One form's contents. @returns Mounted form after effects. */
async function render(children: ReactNode) {
  await act(() => root.render(<StrictMode><form>{children}</form></StrictMode>));
  return host.querySelector("form")!;
}

const items = [{ label: "Alpha", value: "a" }, { label: "Beta", value: "b", description: "Hint" },
  { label: "Locked", value: "c", disabled: true }];

test("modal focus follows the marked text field and skips disabled controls", async () => {
  const form = await render(<>
    <QuireField label="Name" required><QuireInput autoFocus disabled /></QuireField>
    <QuireTextarea autoFocus />
    <QuireInput />
  </>);
  expect(form.querySelector(".qk-field__label")?.textContent).toBe("Name *");
  expect(form.querySelectorAll("[data-autofocus]")).toHaveLength(1);
  expect(form.querySelector("[data-autofocus]")).toBe(form.querySelector("textarea"));
});

test("field semantics connect implicit and explicit native controls and prioritize errors", async () => {
  const form = await render(<QuireFieldset legend="Settings" description="Optional" invalid errorText="Review" legendHidden>
    <QuireField controlId="mail" label="Mail" description="Hint" invalid errorText="Invalid" required busy>
      <QuireInput type="email" />
    </QuireField>
    <QuireField label="Notes" description="Private">
      {({ controlProps }) => <QuireTextarea {...controlProps} defaultValue="😀" maxLength={5} showCount />}
    </QuireField>
  </QuireFieldset>);
  const mail = form.querySelector("input")!;
  expect(mail.id).toBe("mail");
  expect(form.querySelector("label")!.htmlFor).toBe(mail.id);
  expect(mail.required).toBe(true);
  expect(mail.getAttribute("aria-invalid")).toBe("true");
  expect(mail.getAttribute("aria-describedby")!.split(" ").map(id => document.getElementById(id)?.textContent)).toContain("Invalid");
  expect(document.getElementById(form.querySelector("textarea")!.getAttribute("aria-describedby")!)?.textContent).toBe("Private");
  expect(form.textContent).toContain("2/5");
  expect(form.textContent).toContain("Review");
  expect(form.textContent).not.toContain("Optional");
  expect(form.textContent).not.toContain("Hint");
});

test("text controls forward refs, edit and reset, leaving a rejected controlled clear unchanged", async () => {
  const ref = createRef<HTMLInputElement>();
  const change = vi.fn();
  const commit = vi.fn();
  const form = await render(<QuireInput ref={ref} name="title" clearable defaultValue="Draft" onValueChange={change} onValueCommit={commit} />);
  await act(() => form.querySelector("button")!.click());
  expect(document.activeElement).toBe(ref.current);
  expect(change).toHaveBeenCalledWith("");
  expect(new FormData(form).get("title")).toBe("");
  await act(() => { ref.current!.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(commit).toHaveBeenCalledWith("");
  await act(async () => { form.reset(); });
  expect(ref.current!.value).toBe("Draft");
  await render(<QuireInput ref={ref} value="Controlled" clearable onValueChange={change} />);
  await act(() => form.querySelector("button")!.click());
  expect(ref.current!.value).toBe("Controlled");
});

test("a clearable text field keeps the same room with and without a value", async () => {
  const form = await render(<QuireInput clearable defaultValue="" />);
  expect(form.querySelector(".qk-field-action__slot")!.childElementCount).toBe(0);
  await render(<QuireInput key="filled" clearable defaultValue="Draft" />);
  expect(form.querySelector(".qk-field-action__slot > button")!.className).toBe("qk-field-action");
  await render(<QuireInput key="locked" clearable readOnly defaultValue="Draft" />);
  expect(form.querySelector(".qk-field-action__slot")).toBeNull();
});

test("password reveal obeys readonly state and is keyboard accessible", async () => {
  const form = await render(<QuireInput type="password" readOnly />);
  expect(form.querySelector("button")!.disabled).toBe(true);
  await render(<QuireInput type="password" />);
  await act(() => form.querySelector("button")!.click());
  expect(form.querySelector("input")!.type).toBe("text");
});

test("mixed checkboxes and switches expose native and described states", async () => {
  const form = await render(<>
    <QuireCheckbox label="All" defaultChecked="indeterminate" description="Mixed" />
    <QuireSwitch label="Email" name="email" value="yes" defaultChecked />
  </>);
  const input = form.querySelector("input")!;
  expect(input.indeterminate).toBe(true);
  expect(input.getAttribute("aria-checked")).toBe("mixed");
  expect(document.getElementById(input.getAttribute("aria-describedby")!)?.textContent).toBe("Mixed");
  expect(new FormData(form).get("email")).toBe("yes");
  await act(() => form.querySelector<HTMLInputElement>('[role="switch"]')!.click());
  expect(new FormData(form).has("email")).toBe(false);
});

test("bulk toggles preserve disabled and unlisted values, and native reset can be canceled", async () => {
  const change = vi.fn();
  const form = await render(<QuireField label="Types"><QuireCheckboxGroup label="Types" items={items} name="type"
    defaultValue={["a", "c", "hidden"]} onValueChange={change}
    before={state => <button type="button" onClick={state.toggleAll}>{String(state.allChecked)}</button>} /></QuireField>);
  const inputs = Array.from(form.querySelectorAll("input"));
  expect(new Set(inputs.map(input => input.id)).size).toBe(3);
  const button = form.querySelector("button")!;
  expect(button.textContent).toBe("indeterminate");
  await act(() => button.click());
  expect(change).toHaveBeenLastCalledWith(["a", "c", "hidden", "b"]);
  expect(new FormData(form).getAll("type")).toEqual(["a", "b"]);
  await act(() => inputs[0]!.click());
  expect(change).toHaveBeenLastCalledWith(["c", "hidden", "b"]);
  form.addEventListener("reset", event => event.preventDefault(), { once: true });
  await act(async () => { form.reset(); });
  expect(change).toHaveBeenCalledTimes(2);
  await act(async () => { form.reset(); });
  expect(change).toHaveBeenLastCalledWith(["a", "c", "hidden"]);
});

test("radio and segmented options preserve native radio identity, disabled state and readonly keyboard guard", async () => {
  for (const Group of [QuireRadioGroup, QuireSegmented]) {
    const form = await render(<Group items={items} label="Choice" name="choice" defaultValue="b" readOnly />);
    const radios = form.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    expect(radios[2]!.disabled).toBe(true);
    expect(new FormData(form).get("choice")).toBe("b");
    const key = new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true });
    await act(() => { radios[1]!.dispatchEvent(key); });
    expect(key.defaultPrevented).toBe(true);
  }
});

test("toggle buttons submit enabled items in display order and ignore readonly interactions", async () => {
  const change = vi.fn();
  const group = <QuireToggleGroup label="Tags" items={items} multiple defaultValue={["b", "c"]} onValueChange={change} name="tags" />;
  const form = await render(group);
  await act(() => form.querySelector("button")!.click());
  expect(change).toHaveBeenLastCalledWith(["b", "c", "a"]);
  expect(new FormData(form).getAll("tags")).toEqual(["a", "b"]);
  await render(<QuireToggleGroup label="Tags" items={items} readOnly multiple onValueChange={change} />);
  await act(() => form.querySelector("button")!.click());
  expect(change).toHaveBeenCalledOnce();
});

/** @param element - Focus target. @param key - Keyboard command. @returns Completion of its machine updates. */
async function press(element: HTMLElement, key: string) {
  await act(async () => { element.focus(); });
  await act(async () => { element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); });
}

test("pin cells serialize one value, inherit field validation, paste and restore the initial code", async () => {
  const complete = vi.fn();
  const form = await render(<QuireField id="access" label="Code" description="Four digits" required>
    <QuirePinInput defaultValue="12" name="code" onValueComplete={complete} />
  </QuireField>);
  const cells = form.querySelectorAll<HTMLInputElement>(".qk-pin-input__input");
  expect(cells).toHaveLength(4);
  expect(cells[0]!.id).toBe("access");
  expect(cells[0]!.getAttribute("aria-describedby")).toBeTruthy();
  expect(form.checkValidity()).toBe(false);
  await act(async () => {
    cells[0]!.focus();
    const paste = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(paste, "clipboardData", { value: { getData: () => "24680" } });
    cells[0]!.dispatchEvent(paste);
  });
  expect(complete).toHaveBeenCalledExactlyOnceWith("2468");
  expect(new FormData(form).get("code")).toBe("2468");
  expect(form.checkValidity()).toBe(true);
  await act(async () => { form.reset(); });
  expect(new FormData(form).get("code")).toBe("12");
});

test("rating announces half steps, submits keyboard changes and clears to the first focus target", async () => {
  const change = vi.fn();
  const form = await render(<QuireRating label="Score" name="score" allowHalf defaultValue={2.4} required clearable onValueChange={change} />);
  const radios = form.querySelectorAll<HTMLElement>('[role="radio"]');
  expect(radios[2]!.getAttribute("aria-label")).toContain("2.5");
  await press(radios[2]!, "ArrowRight");
  expect(new FormData(form).get("score")).toBe("3");
  await act(async () => { form.querySelector("button")!.click(); });
  expect(change).toHaveBeenLastCalledWith(0);
  expect(form.querySelector('[aria-checked="true"]')).toBeNull();
  expect(new FormData(form).get("score")).toBe("0");
  expect(form.checkValidity()).toBe(false);
  expect(document.activeElement).toBe(radios[0]);
});

test("slider names every thumb and updates the visible value on key input", async () => {
  const change = vi.fn();
  const form = await render(<QuireSlider label="Range" defaultValue={[10, 30]} step={5} unit="%" onValueChange={change} />);
  const thumbs = form.querySelectorAll<HTMLElement>('[role="slider"]');
  expect(thumbs[1]!.getAttribute("aria-label")).toBe("Range 2");
  await press(thumbs[0]!, "ArrowRight");
  expect(change).toHaveBeenLastCalledWith([15, 30]);
  expect(form.textContent).toContain("15 – 30%");
  expect(form.querySelector(".qk-slider__value")!.getAttribute("data-widest")).toBe("100 – 100%");
});

test("numeric keyboard steps preserve the text and parsed value, with independent named units", async () => {
  const change = vi.fn();
  const form = await render(<>
    <QuireInputNumber label="Scale" defaultValue="5" step={2} onValueChange={change} />
    <QuireField label="Size"><QuireInputNumberUnit label="Size" unitLabel="Unit" units={items}
      defaultValue={10} defaultUnit="a" name="amount" unitName="unit" /></QuireField>
  </>);
  const inputs = form.querySelectorAll<HTMLInputElement>(".qk-input-number__input");
  await press(inputs[0]!, "ArrowUp");
  expect(change).toHaveBeenCalledWith("7", expect.objectContaining({ value: "7", valueAsNumber: 7 }));
  expect(new FormData(form).get("amount")).toBe("10");
  expect(new FormData(form).get("unit")).toBe("a");
  expect(form.querySelector("select")!.id).not.toBe(inputs[1]!.id);
});

test("editable accepts a custom preview, enters on click, cancels on Escape and commits on Enter", async () => {
  const edit = vi.fn();
  const revert = vi.fn();
  const commit = vi.fn();
  const form = await render(<QuireEditable variant="block" label="Title" defaultValue="Draft" renderPreview={api => <strong>{api.value}</strong>}
    onEditChange={edit} onValueRevert={revert} onValueCommit={commit} />);
  const input = form.querySelector("input")!;
  await act(async () => { form.querySelector("strong")!.click(); });
  expect(edit).toHaveBeenCalledWith(true);
  await press(input, "Escape");
  expect(revert).toHaveBeenCalledWith("Draft");
  await act(async () => { form.querySelector("strong")!.click(); });
  await press(input, "Enter");
  expect(commit).toHaveBeenCalledWith("Draft");
});

test("editable plain text starts editing from its icon, or from the text once actions are removed", async () => {
  const edit = vi.fn();
  const form = await render(<QuireEditable label="Title" defaultValue="Draft" onEditChange={edit} />);
  const preview = form.querySelector<HTMLElement>(".qk-editable__preview")!;
  expect(preview.tabIndex).toBe(-1);
  expect(preview.getAttribute("aria-label")).toBe("Draft");
  await act(async () => { preview.click(); });
  expect(edit).not.toHaveBeenCalled();
  await act(async () => { form.querySelector<HTMLElement>('[data-part="edit-trigger"]')!.click(); });
  expect(edit).toHaveBeenCalledWith(true);

  const open = vi.fn();
  const bare = await render(<QuireEditable key="bare" label="Title" defaultValue="Draft" controls={false} onEditChange={open} />);
  await act(async () => { bare.querySelector<HTMLElement>(".qk-editable__preview")!.click(); });
  expect(open).toHaveBeenCalledWith(true);
});

test("editable keeps the draft when custom actions gain focus and still cancels outside", async () => {
  const commit = vi.fn();
  const revert = vi.fn();
  const form = await render(<>
    <QuireEditable label="Title" defaultValue="Draft" defaultEdit submitMode="none"
      onValueCommit={commit} onValueRevert={revert}
      renderControls={({ editing, submit, edit }) => editing
        ? <button type="button" onClick={submit}><span>Save</span></button>
        : <button type="button" onClick={edit}>Edit</button>} />
    <button type="button" data-outside>Outside</button>
  </>);
  const input = form.querySelector("input")!;
  const save = form.querySelector("button")!;
  await act(async () => {
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Changed");
    input.dispatchEvent(new InputEvent("input", { bubbles: true }));
  });
  await act(async () => { save.focus(); });
  expect(revert).not.toHaveBeenCalled();
  await act(async () => { save.querySelector("span")!.click(); });
  expect(commit).toHaveBeenCalledWith("Changed");
  await act(async () => { form.querySelector("button")!.click(); });
  await act(async () => { form.querySelector<HTMLButtonElement>("[data-outside]")!.focus(); });
  expect(revert).toHaveBeenCalledWith("Changed");
});

test("tags reject over-limit paste without discarding the draft or adding a partial batch", async () => {
  const invalid = vi.fn();
  const change = vi.fn();
  const form = await render(<QuireTagsInput label="Tags" defaultValue={["A"]} max={2}
    onValueChange={change} onValueInvalid={invalid} />);
  const input = form.querySelector<HTMLInputElement>(".qk-tags-input__input")!;
  await act(async () => {
    input.focus();
    input.value = "B, C";
    input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste", data: "B, C" }));
  });
  expect(invalid).toHaveBeenCalledWith({ reason: "rangeOverflow" });
  expect(change).not.toHaveBeenCalled();
  expect(input.value).toBe("B, C");
  expect(form.querySelector('[role="alert"]')).toBeTruthy();
  await act(async () => { form.querySelector<HTMLButtonElement>(".qk-tags-input__clear")!.click(); });
  expect(change).toHaveBeenLastCalledWith([]);
  expect(form.querySelector('[role="alert"]')).toBeNull();
});

test("a controlled score cannot be cleared by an unaccepted change, and reset restores uncontrolled scores", async () => {
  const change = vi.fn();
  const form = await render(<QuireRating key="fixed" name="rating" label="Rating" value={4} onValueChange={change} clearable />);
  await act(async () => { form.querySelector("button")!.click(); });
  expect(change).toHaveBeenCalledWith(0);
  expect(new FormData(form).get("rating")).toBe("4");
  await render(<QuireRating key="local" name="rating" label="Rating" defaultValue={3} clearable />);
  await act(async () => { form.querySelector("button")!.click(); });
  expect(new FormData(form).get("rating")).toBe("0");
  await act(async () => { form.reset(); });
  expect(new FormData(form).get("rating")).toBe("3");
});

test("read-only pins preserve their submitted code through paste and deletion", async () => {
  const change = vi.fn();
  const form = await render(<QuirePinInput label="Code" name="pin" defaultValue="0020" readOnly onValueChange={change} />);
  const first = form.querySelector<HTMLInputElement>(".qk-pin-input__input")!;
  await press(first, "Delete");
  const paste = new Event("paste", { bubbles: true, cancelable: true });
  await act(() => { first.dispatchEvent(paste); });
  expect(paste.defaultPrevented).toBe(true);
  expect(change).not.toHaveBeenCalled();
  expect(new FormData(form).get("pin")).toBe("0020");
});

test("places host content before a tag without selecting the tag on press", async () => {
  const form = await render(<QuireTagsInput label="Tags" defaultValue={["P0"]} renderItemStart={({ value }) => <button className="dot">{value}</button>} />);
  const preview = form.querySelector(".qk-tags-input__item-preview")!, dot = form.querySelector(".dot")!;
  expect(preview.firstElementChild!.contains(dot)).toBe(true);
  expect(dot.textContent).toBe("P0");
  await act(async () => {
    dot.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    dot.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
  });
  expect(preview.hasAttribute("data-highlighted")).toBe(false);
  expect(form.querySelector(".qk-tags-input__delete")).toBeTruthy();
});
