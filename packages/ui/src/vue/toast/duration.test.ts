import { expect, it } from "vitest";
import { createQuireKitToaster } from "./create-toaster";

it("keeps notifications with an action up longer unless a duration is set", () => {
  const toaster = createQuireKitToaster({ placement: "bottom" }), action = { label: "撤销", onClick: () => undefined };
  toaster.success({ id: "undo", title: "已删除", action });
  toaster.success({ id: "own", title: "已删除", action, duration: 3000 });
  toaster.success({ id: "plain", title: "已保存" });
  const time = (id: string) => toaster.getVisibleToasts().find(item => item.id === id)?.duration;
  expect([time("undo"), time("own"), time("plain")]).toEqual([8000, 3000, undefined]);
});

it("follows the duration set for the whole store", () => {
  const toaster = createQuireKitToaster({ placement: "bottom", duration: 4000 });
  toaster.success({ id: "undo", title: "已删除", action: { label: "撤销", onClick: () => undefined } });
  expect(toaster.getVisibleToasts()[0]?.duration).not.toBe(8000);
});
