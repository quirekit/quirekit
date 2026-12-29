// @vitest-environment happy-dom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { EditorSignatureReview } from "./library";

it("renders an accordion with host evidence only for its selected entry", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const select = vi.fn();
  const entries = ["Anne","Bea"].map((title,index) => ({
    key:String(index),title,subtitle:"Page 1",conclusion:"Check "+title,status:{label:"Unknown",color:"neutral" as const},
    groups:[{title:"Identity",items:[{key:"name",label:"Name",value:title}]}]
  }));
  try {
    await act(async () => root.render(h(EditorSignatureReview,{locale:"en",active:0,entries,onSelect:select,
      appearance:index => h("img",{alt:"Stamp "+index}), actions:index => h("button",null,"View "+index),
      beforeFacts:(index,group) => h("span",null,"Evidence "+index+"."+group)})));
    expect(container.querySelectorAll(".qk-signature-review__head")).toHaveLength(2);
    expect(container.querySelector('[alt="Stamp 1"]')).toBeTruthy();
    expect(container.textContent).toContain("Evidence 0.0");
    expect(container.textContent).toContain("View 0");
    expect(container.textContent).not.toContain("Check Bea");
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Previous signature"]')!.click());
    expect(select).toHaveBeenCalledWith(1);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
