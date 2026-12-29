// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { expect, it } from "vitest";
import Tabs from "./tabs.vue";

it("allows explicit activation of a selected wrapped tab without an underline spanning rows", async () => {
  const clicks: string[] = [];
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(Tabs, {
    label: "Products", wrap: true, modelValue: "first", activationMode: "manual",
    items: [{ value: "first", label: "First" }, { value: "next", label: "Next", disabled: true }],
    onTriggerClick: value => { clicks.push(value); }
  }) });
  app.mount(host);
  try {
    await nextTick();
    const list = host.querySelector(".qk-tabs__list--wrap")!;
    expect(list.querySelector(".qk-tabs__indicator")).toBeNull();
    list.querySelectorAll<HTMLButtonElement>('[role="tab"]').forEach(button => button.click());
    expect(clicks).toEqual(["first"]);
  } finally { app.unmount(); host.remove(); }
});

it("links external panels without rendering duplicate content containers", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(Tabs, {
    label: "Tasks", renderPanels: false,
    items: [{ value: "home", label: "Home", panelId: "toolbar" }]
  }) });
  app.mount(host);
  await nextTick();
  try {
    expect(host.querySelector('[role="tab"]')?.getAttribute("aria-controls")).toBe("toolbar");
    expect(host.querySelector(".qk-tabs__panels")).toBeNull();
  } finally { app.unmount(); host.remove(); }
});

it("retains the first lazy panel and destroys content only when requested", async () => {
  const { ref } = await import("vue");
  const value = ref("first");
  const unmount = ref(false);
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(Tabs, {
    label: "Drafts", modelValue: value.value, lazyMount: true, unmountOnExit: unmount.value,
    items: [{ value: "first", label: "First" }, { value: "second", label: "Second" }]
  }, { content: ({ item }: { item: { value: string } }) => h("input", { "data-draft": item.value }) }) });
  app.mount(host);
  await nextTick();
  try {
    const input = host.querySelector<HTMLInputElement>('[data-draft="first"]')!;
    input.value = "Keep this draft";
    expect(host.querySelector('[data-draft="second"]')).toBeNull();
    value.value = "second";
    await nextTick();
    value.value = "first";
    await nextTick();
    expect(host.querySelector('[data-draft="first"]')).toBe(input);
    expect(input.value).toBe("Keep this draft");
    unmount.value = true;
    value.value = "second";
    await nextTick();
    expect(host.querySelector('[data-draft="first"]')).toBeNull();
    value.value = "first";
    await nextTick();
    expect(host.querySelector<HTMLInputElement>('[data-draft="first"]')!.value).toBe("");
  } finally { app.unmount(); host.remove(); }
});

it("reveals a programmatically selected tab within its own horizontal header", async () => {
  const { ref } = await import("vue");
  const selected = ref("view");
  const host = document.createElement("div");
  host.style.overflowX = "auto";
  document.body.append(host);
  const app = createApp({render:() => h(Tabs, {
    label:"Tasks",renderPanels:false,modelValue:selected.value,
    items:[{value:"master",label:"Slide Master",panelId:"ribbon"},{value:"view",label:"View",panelId:"ribbon"}]
  })});
  app.mount(host);
  try {
    await nextTick();
    Object.defineProperties(host,{clientWidth:{value:200},scrollWidth:{value:340}});
    host.getBoundingClientRect = () => new DOMRect(10,25,200,40);
    host.querySelector<HTMLButtonElement>('[role="tab"]')!.getBoundingClientRect = () => new DOMRect(-80,25,80,40);
    host.scrollLeft=140;
    host.scrollTop=7;
    selected.value="master";
    await nextTick();
    await new Promise(resolve => setTimeout(resolve,0));
    expect(host.scrollLeft).toBe(50);
    expect(host.scrollTop).toBe(7);
  } finally { app.unmount(); host.remove(); }
});
