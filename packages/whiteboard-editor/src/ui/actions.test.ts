// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { bindWhiteboardActions } from "./actions";
import type { WhiteboardActionsProjection } from "./types";

it("revalidates active preview controls after locale, theme, permission and target changes", async () => {
  const host = document.createElement("figure"), container = host.appendChild(document.createElement("div"));
  host.lang = "en";
  host.dataset.qkScheme = "light";
  const source = {document:createWhiteboardDocument("id"),edit:vi.fn(),rename:vi.fn(),readOnly:false};
  const render = vi.fn<(snapshot: WhiteboardActionsProjection) => void>();
  const binding = bindWhiteboardActions(container,source,render);
  const first = render.mock.calls[0]![0];
  expect(first.items.map(item => item.disabled)).toEqual([false,false,true]);
  first.execute("edit");
  expect(source.edit).toHaveBeenCalledOnce();
  host.lang = "zh-CN";
  host.dataset.qkScheme = "dark";
  await vi.waitFor(() => expect(render.mock.lastCall![0]).toMatchObject({locale:"zh-CN",theme:{scheme:"dark"}}));
  expect(render.mock.lastCall![0].items[1]?.label).toBe("重命名白板");
  binding.update({...source,readOnly:true});
  first.execute("rename");
  expect(render.mock.lastCall![0].items.every(item => item.disabled)).toBe(true);
  expect(source.rename).not.toHaveBeenCalled();
  binding.update(source);
  binding.destroy();
  first.execute("edit");
  expect(source.edit).toHaveBeenCalledOnce();
});
