import { describe, expect, it, vi } from "vitest";
import { runClassicClipboard } from "./transfer";

describe("Classic async clipboard ownership", () => {
  it.each(["selection", "document", "view", "read-only", "destroyed"])(
    "abandons pending paste when the original %s changes", async change => {
      const readText = vi.fn(async () => "private draft");
      const focus = vi.fn();
      const ownerDocument = { defaultView: { navigator: { clipboard: { readText } } } };
      const selection = { eq: (other: unknown) => other === selection };
      const pm = { doc: {}, selection };
      const editor = { state: { pm }, mountedView: {}, view: { focus }, isEditable: true, isDestroyed: false };
      const context = { root: { ownerDocument }, editor } as unknown as Parameters<typeof runClassicClipboard>[0];
      const blocked = vi.fn();
      const pending = runClassicClipboard(context,"paste-text",blocked);
      expect(readText).toHaveBeenCalledOnce();
      if (change === "selection") pm.selection = { eq: () => false };
      if (change === "document") pm.doc = {};
      if (change === "view") editor.mountedView = {};
      if (change === "read-only") editor.isEditable = false;
      if (change === "destroyed") editor.isDestroyed = true;
      await expect(pending).resolves.toBe(false);
      expect(blocked).not.toHaveBeenCalled();
      expect(focus).not.toHaveBeenCalled();
    }
  );
});
