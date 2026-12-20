// @vitest-environment happy-dom
import { effectScope, nextTick, ref, shallowRef } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import { useTaskPanelViewport } from "./viewport";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("follows keyboard height and offset, releases zoom to the browser and detaches on close", async () => {
  const visual = Object.assign(new EventTarget(), { height: 568, offsetTop: 0, scale: 1 });
  vi.stubGlobal("visualViewport", visual);
  let frame: FrameRequestCallback | undefined;
  const request = vi.spyOn(window, "requestAnimationFrame").mockImplementation(cb => { frame = cb; return 7; });
  const cancel = vi.spyOn(window, "cancelAnimationFrame");
  const scope = effectScope();
  const host = shallowRef<HTMLElement>();
  const open = ref(true);
  const full = scope.run(() => useTaskPanelViewport(host, open, ref(), true))!;
  host.value = document.createElement("header");
  await nextTick();
  expect(full.value["--qk-visible-height"]).toBe("568px");
  visual.height = 271;
  visual.offsetTop = 84;
  visual.dispatchEvent(new Event("resize"));
  visual.dispatchEvent(new Event("scroll"));
  expect(request).toHaveBeenCalledOnce();
  frame!(0);
  expect(full.value).toEqual({ "--qk-visible-height": "271px", "--qk-visible-top": "84px" });
  visual.scale = 2;
  visual.dispatchEvent(new Event("resize"));
  frame!(0);
  expect(full.value).toEqual({});
  visual.dispatchEvent(new Event("resize"));
  open.value = false;
  await nextTick();
  expect(cancel).toHaveBeenCalledWith(7);
  request.mockClear();
  visual.dispatchEvent(new Event("scroll"));
  expect(request).not.toHaveBeenCalled();
  scope.stop();
});
