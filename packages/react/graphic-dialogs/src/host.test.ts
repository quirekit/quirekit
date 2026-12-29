// @vitest-environment happy-dom
import { isValidElement, type ReactNode, type ReactElement } from "react";
import { expect, it, vi } from "vitest";
import { ownGraphicRequest } from "./request";
import { createGraphicDialogs } from "./host";
import type { GraphicDialogs } from "./types";

/** @returns A request with a trackable target and no document rendering. */
function request() {
  return { release: vi.fn() } as unknown as Parameters<GraphicDialogs["mindMap"]>[0];
}

it("releases a superseded dialog once and ignores its stale callbacks", async () => {
  const show = vi.fn<(node: ReactNode) => void>();
  const dialogs = createGraphicDialogs(show, {}, () => "en");
  const first = request(), next = request(), one = new AbortController(), two = new AbortController();
  const old = await dialogs.mindMap(first, document, one.signal);
  const current = await dialogs.mindMap(next, document, two.signal);
  old.close();
  one.abort();
  expect(first.release).toHaveBeenCalledTimes(1);
  expect(next.release).not.toHaveBeenCalled();
  const element = show.mock.lastCall![0];
  type Mount = ReactElement<{children:ReactElement<{request:{release():void}}> }>;
  if (!isValidElement<{ children:Mount;locale:string }>(element)) throw new Error("Expected a mounted dialog");
  expect(element.props.locale).toBe("en");
  element.props.children.props.children.props.request.release();
  two.abort();
  current.close();
  expect(next.release).toHaveBeenCalledTimes(1);
  expect(show).toHaveBeenLastCalledWith(null);
});

it("does not render a canceled request and frees targets on render failure", async () => {
  const show = vi.fn<(node: ReactNode) => void>();
  const dialogs = createGraphicDialogs(show, {}, () => "zh-CN");
  const aborted = request(), failed = request(), signal = new AbortController();
  signal.abort();
  await dialogs.mindMap(aborted, document, signal.signal);
  expect(aborted.release).toHaveBeenCalledTimes(1);
  expect(show.mock.calls.flat().every(node => node === null)).toBe(true);
  show.mockImplementationOnce(() => { throw new Error("unmounted"); });
  await expect(dialogs.mindMap(failed, document, new AbortController().signal)).rejects.toThrow("unmounted");
  expect(failed.release).toHaveBeenCalledTimes(1);
});

it("keeps the original draft and releases it once across a close callback and teardown", () => {
  const value = {title:"Notes"};
  const target = {value,release:vi.fn()};
  const draft = ownGraphicRequest(target);
  expect(draft.value).toBe(value);
  draft.release();
  draft.release();
  expect(target.release).toHaveBeenCalledTimes(1);
});
