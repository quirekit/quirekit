// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { firstEnabledMenuValue } from "./focus";

it("seeds virtual focus only from enabled items in this menu level", () => {
  const host = document.createElement("div");
  host.innerHTML = `
    <div data-scope="menu" data-part="content">
      <div role="menuitem" data-value="disabled" data-disabled></div>
      <div role="menuitem" data-value="unavailable" aria-disabled="true"></div>
      <div data-scope="menu" data-part="content">
        <div role="menuitem" data-value="nested"></div>
      </div>
      <div role="group"><div role="menuitemcheckbox" data-value="first"></div></div>
      <div role="menuitem" data-value="other"></div>
    </div>`;
  const root = host.firstElementChild as HTMLElement;
  expect(firstEnabledMenuValue(root)).toBe("first");
  expect(firstEnabledMenuValue(root.querySelector<HTMLElement>('[data-part="content"]'))).toBe("nested");
  root.querySelector('[role="group"]')?.remove();
  root.querySelector('[data-value="other"]')?.remove();
  expect(firstEnabledMenuValue(root)).toBeUndefined();
});
