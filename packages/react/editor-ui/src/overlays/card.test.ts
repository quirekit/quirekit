// @vitest-environment happy-dom
import { act, createElement as h, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { EditorUIContextCardAction } from "../workspace/actions";
import { EditorUIContextCard } from "./card";

it("owns a single document-local card and releases dismissal listeners when hidden", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = document.createElement("div");
  const layer = document.createElement("div");
  document.body.append(root, layer);
  const react = createRoot(root);
  const onClose = vi.fn(), onClick = vi.fn();
  const props = {
    label: "Link", root, documentHost: layer, onClose, leading: "URL", body: "Details",
    resolveAnchor: () => [{ x: 140, y: 160, width: 80, height: 20 }]
  };
  try {
    await act(async () => react.render(h(StrictMode, null,
      h(EditorUIContextCard, { ...props, show: true },
        h(EditorUIContextCardAction, { label: "Remove", icon: "trash", disabled: true, onClick }),
        h(EditorUIContextCardAction, { label: "Edit", icon: "edit", onClick })))));
    expect(layer.querySelectorAll('[role="dialog"][aria-label="Link"]')).toHaveLength(1);
    expect(layer.querySelector(".qk-editor-context-card__body")?.textContent).toBe("Details");
    const actions = layer.querySelectorAll<HTMLButtonElement>(".qk-editor-context-card__action");
    expect(actions).toHaveLength(2);
    await act(async () => actions[0]!.click());
    expect(onClick).not.toHaveBeenCalled();
    await act(async () => actions[1]!.click());
    expect(onClick).toHaveBeenCalledOnce();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(onClose).toHaveBeenCalledOnce();
    await act(async () => react.render(h(EditorUIContextCard, { ...props, show: false })));
    expect(layer.querySelector(".qk-editor-context-card-surface")).toBeNull();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(onClose).toHaveBeenCalledOnce();
  } finally {
    await act(async () => react.unmount());
    root.remove();
    layer.remove();
    vi.unstubAllGlobals();
  }
});
