// @vitest-environment happy-dom
import { act, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { QuireTooltipRoot, QuireTooltipTrigger } from "../src/tooltip/tooltip";

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

it("ends the page-wide subscription of a tooltip removed in the update that mounted it", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // The store is module-private; its subscriber set is the only place that receives these callbacks.
  const live = new Set<unknown>(), seen: unknown[] = [];
  const add = Set.prototype.add, remove = Set.prototype.delete;
  /** @param value - Set member. @returns Whether it is the tooltip store's subscriber. */
  const subscriber = (value: unknown): boolean => typeof value === "function" && Function.prototype.toString.call(value).includes("id.change");
  vi.spyOn(Set.prototype, "add").mockImplementation(function (this: Set<unknown>, value) {
    if (this !== live && subscriber(value)) { add.call(live, value); seen.push(value); }
    return add.call(this, value);
  });
  vi.spyOn(Set.prototype, "delete").mockImplementation(function (this: Set<unknown>, value) {
    if (this !== live && subscriber(value)) remove.call(live, value);
    return remove.call(this, value);
  });
  /** @param props - Button text. @returns One tooltip. */
  function Tip({ label }: { /** Button text. */ label: string }) {
    return <QuireTooltipRoot><QuireTooltipTrigger>{label}</QuireTooltipTrigger></QuireTooltipRoot>;
  }
  /** @param props - Whether the lasting tooltip shows. @returns A bar folding one tooltip while it mounts. */
  function Bar({ kept }: { /** Whether the lasting tooltip shows. */ kept: boolean }) {
    const [folded, setFolded] = useState(false);
    useLayoutEffect(() => setFolded(true), []);
    return <>{kept && <Tip label="Kept" />}{!folded && <Tip label="Folded" />}</>;
  }
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root.render(<Bar kept />); });
  expect(seen.length).toBeGreaterThan(0);
  expect(live.size).toBe(1);
  await act(async () => { root.render(<Bar kept={false} />); });
  expect(live.size).toBe(0);
  await act(async () => { root.unmount(); });
});
