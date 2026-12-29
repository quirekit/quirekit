// @vitest-environment happy-dom
import { createApp, h, nextTick, ref, type App } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import { EditorToolDialog } from "./index";
import { editorUIFileLanguage, editorUIFileLocale, EditorUIBookmarkList, EditorUIOpenPasswordDialog, EditorUIDocumentTitle, EditorUINoticeOverlay, EditorUIZoomControl } from "./index";

const host = document.createElement("div");
let app: App | undefined;
afterEach(() => {
  app?.unmount();
  app = undefined;
  document.body.replaceChildren();
});

/** @param view - Render function for the controlled test host. */
async function mount(view: () => ReturnType<typeof h>): Promise<void> {
  document.body.append(host);
  app = createApp({ render: view });
  app.mount(host);
  await nextTick();
}

it.each([[560, "drawer"], [561, "dialog"]] as const)("presents one editor task inside a %d px host", async (width, surface) => {
  const owner = document.createElement("section");
  Object.defineProperty(owner, "clientWidth", { value:width });
  document.body.append(owner);
  const close = vi.fn();
  await mount(() => h(EditorToolDialog, {
    open:true, title:"Replace", description:"Content", themeRoot:owner, errorText:"Choose a file",
    nonModal:true, "onUpdate:open":close
  }, {default:() => h("input"), footer:() => h("button","Apply")}));
  await vi.waitFor(() => expect(owner.querySelector(`.qk-${surface}__title`)?.textContent).toBe("Replace"));
  expect(owner.querySelectorAll("input")).toHaveLength(1);
  expect(owner.querySelector("footer")?.textContent).toBe("Apply");
  expect(owner.textContent).toContain("Choose a file");
  if (surface === "dialog") expect(owner.querySelector(".qk-dialog__backdrop")).toBeNull();
  owner.querySelector<HTMLButtonElement>(`.qk-${surface}__close-trigger`)!.click();
  await vi.waitFor(() => expect(close).toHaveBeenCalledWith(false));
});

it("keeps bookmark navigation available in read-only mode and blocks both actions while busy", async () => {
  const readOnly = ref(true);
  const busy = ref(false);
  const navigate = vi.fn();
  const remove = vi.fn();
  await mount(() => h(EditorUIBookmarkList, {
    entries: [{ name: "Second", preview: "" }, { name: "First", preview: "Chapter 1" }],
    goToLabel: "Go to", deleteLabel: "Delete", emptyPreview: "Empty range",
    readOnly: readOnly.value, busy: busy.value, onNavigate: navigate, onRemove: remove
  }));
  const [first, second] = host.querySelectorAll<HTMLButtonElement>('[data-action="bookmark-goto"]');
  const trash = host.querySelector<HTMLButtonElement>('[data-action="bookmark-delete"]')!;
  expect(first!.textContent).toContain("Empty range");
  expect(second!.textContent).toContain("Chapter 1");
  expect(first!.type).toBe("button");
  first!.click();
  expect(navigate).toHaveBeenCalledWith("Second");
  expect(trash.disabled).toBe(true);
  readOnly.value = false;
  await nextTick();
  trash.click();
  expect(remove).toHaveBeenCalledWith("Second");
  busy.value = true;
  await nextTick();
  expect(first!.disabled).toBe(true);
  expect(trash.disabled).toBe(true);
});

it("reconciles a rejected rename and follows the next external filename", async () => {
  const name = ref("Report.XLSX");
  const rename = vi.fn();
  await mount(() => h(EditorUIDocumentTitle, {
    filename: name.value, label: "Workbook", extension: ".xlsx", onRename: rename
  }));
  const preview = host.querySelector<HTMLElement>(".qk-editable__preview")!;
  expect(preview.textContent).toBe("Report");
  preview.click();
  await nextTick();
  const input = host.querySelector<HTMLInputElement>("input")!;
  input.value = "Rejected";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await nextTick();
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await vi.waitFor(() => expect(rename).toHaveBeenCalledWith("Rejected"));
  expect(preview.textContent).toBe("Report");
  name.value = "Other.xlsx";
  await nextTick();
  expect(preview.textContent).toBe("Other");
});

it("does not allow a read-only title to enter editing", async () => {
  await mount(() => h(EditorUIDocumentTitle, { filename: "Report.pdf", label: "PDF", readOnly: true }));
  host.querySelector<HTMLElement>(".qk-editable__preview")!.click();
  await nextTick();
  const input = host.querySelector("input")!;
  expect(input.readOnly).toBe(true);
  expect(input.style.visibility).toBe("hidden");
});

it("uses the host decision and releases the listener when the overlay unmounts", async () => {
  const stop = vi.fn();
  let refresh!: () => void;
  let visible = true;
  const source = {
    read: async () => visible,
    subscribe: (callback: () => void) => { refresh = callback; return stop; }
  };
  const label = ref("开发版");
  await mount(() => h(EditorUINoticeOverlay, {
    source, label: label.value, linkTitle: "License", href: "/pricing", badgeClass: "badge"
  }));
  await nextTick();
  expect(host.querySelector("a.badge")?.textContent).toBe("开发版");
  label.value = "Development";
  await nextTick();
  expect(host.querySelector("a")?.textContent).toBe("Development");
  expect(stop).not.toHaveBeenCalled();
  visible = false;
  refresh();
  await Promise.resolve();
  await nextTick();
  expect(host.querySelector("a")).toBeNull();
  app!.unmount();
  app = undefined;
  expect(stop).toHaveBeenCalledOnce();
});

it("uses fixed and preset zoom steps without mutating either viewport", async () => {
  const step = ref(false);
  const zoom = vi.fn();
  await mount(() => h(EditorUIZoomControl, {
    value: "fit", percent: 83, modes: [{ label: "Fit", value: "fit" }], label: "Zoom",
    outLabel: "Out", inLabel: "In", onZoom: zoom, ...(step.value ? { step: 10 } : {})
  }));
  const click = () => host.querySelector<HTMLButtonElement>('[aria-label="In"]')!.click();
  click();
  step.value = true;
  await nextTick();
  click();
  expect(zoom.mock.calls).toEqual([[100], [93]]);
});

it("decodes only supported languages and keeps each file menu selection local to the owner", () => {
  const menu = editorUIFileLanguage("zh-CN", "语言", "中文");
  expect(menu).toMatchObject({
    kind: "submenu", children: [{ selectedValue: "lang-zh-CN", children: [
      { value: "lang-zh-CN", label: "中文", closeOnSelect: true }, { value: "lang-en", closeOnSelect: true }
    ] }]
  });
  expect(["lang-zh-CN", "lang-en", "language", "lang-fr", "export"].map(editorUIFileLocale))
    .toEqual(["zh-CN", "en", undefined, undefined, undefined]);
});

it("clears password drafts on file changes and submits only once while busy", async () => {
  const name = ref("a.pdf");
  const busy = ref(false);
  const answer = vi.fn(() => { busy.value = true; });
  await mount(() => h(EditorUIOpenPasswordDialog, {
    name: name.value, title: "Open", label: "Password", description: "Encrypted",
    error: "", openLabel: "Open", cancelLabel: "Cancel", busy: busy.value, onAnswer: answer
  }));
  await vi.waitFor(() => expect(document.querySelector("input[type=password]")).toBeTruthy());
  const field = document.querySelector<HTMLInputElement>("input[type=password]")!;
  field.value = "first";
  field.dispatchEvent(new Event("input"));
  await nextTick();
  name.value = "b.pdf";
  await nextTick();
  expect(field.value).toBe("");
  const form = field.closest("form")!;
  form.dispatchEvent(new Event("submit"));
  expect(answer).not.toHaveBeenCalled();
  field.value = "second";
  field.dispatchEvent(new Event("input"));
  await nextTick();
  form.dispatchEvent(new Event("submit"));
  await nextTick();
  expect(field.value).toBe("");
  form.dispatchEvent(new Event("submit"));
  expect(answer).toHaveBeenCalledExactlyOnceWith("second");
});
