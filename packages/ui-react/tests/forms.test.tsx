// @vitest-environment happy-dom
import { StrictMode, act, createRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireForm, QuireFormField, type QuireKitFormContext } from "../src";

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

/** @param tree - Controls mounted with double effect setup and cleanup. @returns Completion of the DOM commit. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode>{tree}</StrictMode>));
}

test("nested paths, literal keys and opt-out drafts survive strict mode correctly", async () => {
  const ref = createRef<QuireKitFormContext>();
  /** @param shown - Whether conditional controls are mounted. @returns A form that retains only the requested values. */
  function scene(shown: boolean) {
    return <QuireForm ref={ref} initialValues={{ people: [{ name: "First" }] }}>
      {shown && <QuireFormField name="people.0.name" label="Name">{({ value }) => <span>{value}</span>}</QuireFormField>}
      {shown && <QuireFormField name="[note.text]" label="Note" keepValueOnUnmount={false}>{() => null}</QuireFormField>}
    </QuireForm>;
  }
  await render(scene(true));
  const form = ref.current!;
  await act(() => {
    form.setFieldValue("people[0].name", "Alice");
    form.setFieldValue("[note.text]", "Draft");
  });
  expect(form.values).toEqual({ people: [{ name: "Alice" }], "note.text": "Draft" });
  expect(Object.isFrozen(form.values.people)).toBe(true);
  await render(scene(false));
  expect(form.values).toEqual({ people: [{ name: "Alice" }] });
  await render(scene(true));
  expect(container.textContent).toContain("Alice");
  await act(() => { form.resetForm(); });
  expect(form.values).toEqual({ people: [{ name: "First" }] });
  expect(form.meta.dirty).toBe(false);
});

test("submission locks mutations, reports server errors and lets a corrected retry succeed", async () => {
  const ref = createRef<QuireKitFormContext>();
  let finish!: () => void;
  const saving = new Promise<void>(resolve => { finish = resolve; });
  const save = vi.fn(() => saving);
  const success = vi.fn();
  await render(<QuireForm ref={ref} onSubmit={save} onSuccess={success} focusOnError={false} initialValues={{ name: "First" }}>
    <QuireFormField name="name" label="Name" required>{() => null}</QuireFormField>
  </QuireForm>);
  const form = ref.current!;
  let first!: Promise<void>;
  await act(async () => { first = form.submit(); });
  expect(form.isSubmitting).toBe(true);
  expect(form.setFieldValue("name", "Second")).toBe(false);
  expect(form.setValues({ name: "Other" })).toBe(false);
  expect(form.resetForm()).toBe(false);
  await act(async () => {
    await form.submit();
    form.setErrors({ name: "In use" });
    finish();
    await first;
  });
  expect(save).toHaveBeenCalledOnce();
  expect(form.errors.name).toBe("In use");
  expect(success).not.toHaveBeenCalled();
  await act(async () => {
    form.setFieldValue("name", "Second");
    await form.submit();
  });
  expect(form.submitCount).toBe(2);
  expect(success).toHaveBeenCalledWith({ name: "Second" });
  expect(form.isSubmitting).toBe(false);
});

test("reset invalidates a late validation and touched dependencies use the new draft immediately", async () => {
  const ref = createRef<QuireKitFormContext>();
  let finish!: (value: string) => void;
  const delayed = new Promise<string>(resolve => { finish = resolve; });
  await render(<QuireForm ref={ref}>
    <QuireFormField name="code" label="Code" dependsOn={["pin"]}
      rules={(value, context) => value === "slow" ? delayed : value === context.form.pin || "Mismatch"}>{() => null}</QuireFormField>
  </QuireForm>);
  const form = ref.current!;
  await act(() => { form.setFieldValue("code", "slow"); });
  expect(form.isValidating).toBe(true);
  await act(async () => {
    form.resetForm({ values: { code: "ok", pin: "ok" } });
    finish("Old error");
    await delayed;
  });
  expect(form.errors).toEqual({});
  expect(form.isValidating).toBe(false);
  await act(async () => {
    form.setFieldTouched("code", true);
    form.setFieldValue("pin", "another");
  });
  expect(form.errors.code).toBe("Mismatch");
  await act(async () => {
    form.setFieldValue("pin", "ok");
    expect((await form.validate()).valid).toBe(true);
  });
});

test("a previously invalid field rechecks when its form is re-enabled", async () => {
  const ref = createRef<QuireKitFormContext>();
  /** @param disabled - Inherited field state. @returns A single required field. */
  function scene(disabled: boolean) {
    return <QuireForm ref={ref} disabled={disabled}>
      <QuireFormField name="value" label="Value" required requiredMessage="Missing">{() => null}</QuireFormField>
    </QuireForm>;
  }
  await render(scene(false));
  await act(async () => { await ref.current!.validate(); });
  expect(ref.current!.errors.value).toBe("Missing");
  await render(scene(true));
  expect(ref.current!.errors).toEqual({});
  await render(scene(false));
  expect(ref.current!.errors.value).toBe("Missing");
});
