import { expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";
import { useLocalFonts } from "./access";

/** @param initial - Permission before opening a picker. @returns An isolated owner realm and its picker controllers. */
function setup(initial: PermissionState = "prompt") {
  const permission = Object.assign(new EventTarget(), { state: initial });
  const query = vi.fn(async () => permission);
  const enumerate = vi.fn(async () => [{ family: "Example" }]);
  const owner = { defaultView: { isSecureContext: true, navigator: { permissions: { query } },
    queryLocalFonts: enumerate } } as unknown as Document;
  /** @returns A picker whose lifetime is independent of other controls in this document. */
  function mount() {
    const scope = effectScope();
    const open = ref(false);
    const picker = scope.run(() => useLocalFonts(() => owner, open))!;
    return { ...picker, open, dispose: () => scope.stop() };
  }
  /** @param state - Browser-reported change to this site's permission. */
  function change(state: PermissionState): void {
    permission.state = state;
    permission.dispatchEvent(new Event("change"));
  }
  return { mount, query, enumerate, owner, change };
}

it("checks on first open, shares one request across fields, and forgets names on revocation", async () => {
  const { query, enumerate, mount, change } = setup();
  const toolbar = mount(), panel = mount();
  expect(query).not.toHaveBeenCalled();
  toolbar.open.value = panel.open.value = true;
  await vi.waitFor(() => expect(toolbar.catalog.value.phase).toBe("prompt"));
  expect(query).toHaveBeenCalledTimes(1);
  expect(enumerate).not.toHaveBeenCalled();
  toolbar.request();
  panel.request();
  expect(enumerate).toHaveBeenCalledTimes(1);
  change("granted");
  await vi.waitFor(() => expect(panel.catalog.value.phase).toBe("ready"));
  toolbar.dispose();
  panel.open.value = false;
  expect(panel.catalog.value.families).toHaveLength(0);
  panel.open.value = true;
  expect(panel.catalog.value.families).toHaveLength(1);
  expect(enumerate).toHaveBeenCalledTimes(1);
  change("denied");
  expect(panel.catalog.value.phase).toBe("denied");
  expect(panel.catalog.value.families).toHaveLength(0);
  panel.dispose();
});

it("loads a previous grant without prompting and ignores a late response after revocation", async () => {
  const { mount, enumerate, change } = setup("granted");
  let finish!: (fonts: { family: string }[]) => void;
  enumerate.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const picker = mount();
  picker.open.value = true;
  await vi.waitFor(() => expect(enumerate).toHaveBeenCalledTimes(1));
  change("prompt");
  finish([{ family: "Revoked" }]);
  await Promise.resolve();
  expect(picker.catalog.value.phase).toBe("prompt");
  expect(picker.catalog.value.families).toHaveLength(0);
  picker.dispose();
});

it("leaves blocked browsers alone and allows an explicit retry after transient failures", async () => {
  const { mount, query, owner, enumerate } = setup();
  enumerate.mockRejectedValueOnce(new Error("Unavailable"));
  const picker = mount();
  picker.open.value = true;
  await vi.waitFor(() => expect(picker.catalog.value.phase).toBe("prompt"));
  picker.request();
  await vi.waitFor(() => expect(picker.catalog.value.phase).toBe("error"));
  picker.request();
  await vi.waitFor(() => expect(picker.catalog.value.phase).toBe("ready"));
  picker.dispose();
  Object.assign(owner.defaultView!, { queryLocalFonts: undefined });
  const replacement = mount();
  replacement.open.value = true;
  await Promise.resolve();
  expect(replacement.catalog.value.phase).toBe("unsupported");
  expect(query).toHaveBeenCalledTimes(1);
  replacement.dispose();
});
