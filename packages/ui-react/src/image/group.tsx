import { createContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { QuireKitImagePreviewOptions } from "@quirekit/ui/shared";
import { QuireImagePreview } from "./preview";
import type { Gallery, GroupProps, Member } from "./types";

export const ImageGroup = createContext<Gallery | null>(null);
export const ProseGroup = createContext<Gallery | null>(null);

/** @param props - Related images in visual order. @returns One shared viewer per region. */
export function ImagePreviewGroup({ fallbackRef, prose, actions, children, ...options }: GroupProps) {
  const [members] = useState(() => new Map<string, Member>());
  const [view, setView] = useState<{ id: string; items: Member[]; options: QuireKitImagePreviewOptions | undefined }>();
  const opened = useRef(false);
  const trigger = useRef<HTMLElement>(null);
  const context = useMemo<Gallery>(() => {
    /** @returns Members owned by this article or attachment strip in DOM order. */
    function ordered() {
      return [...members.values()].filter(({ element }) => element.isConnected && (!prose ||
        element.parentElement?.closest(".qk-prose, [data-qk-not-prose]:not(.qk-prose-image), [data-qk-not-typography]:not(.qk-prose-image)") === fallbackRef.current
      )).sort((a, b) => a.element.compareDocumentPosition(b.element) & 4 ? -1 : 1);
    }
    /** Coalesce removals and reinsertions from the same React commit. */
    function refresh() {
      if (!opened.current) return;
      queueMicrotask(() => {
        if (!opened.current) return;
        const items = ordered();
        if (!items.length) { opened.current = false; setView(undefined); return; }
        setView(previous => {
          if (!previous || items.length === previous.items.length && items.every((item, index) => item === previous.items[index])) return previous;
          const index = previous.items.findIndex(entry => entry.item.id === previous.id);
          const id = items.some(entry => entry.item.id === previous.id) ? previous.id : items[Math.min(index, items.length - 1)]!.item.id;
          return { ...previous, items, id };
        });
      });
    }
    return {
      register(entry) {
        members.set(entry.item.id, entry);
        refresh();
        return () => { members.delete(entry.item.id); refresh(); };
      },
      open(id, element, overrides) {
        const items = ordered();
        if (!items.some(entry => entry.item.id === id)) return false;
        trigger.current = element;
        opened.current = true;
        setView({ id, items, options: overrides });
        return true;
      }
    };
  }, [members, fallbackRef, prose]);
  useLayoutEffect(() => {
    if (!view || !fallbackRef.current) return;
    const observer = new MutationObserver(() => {
      for (const entry of view.items) {
        if (!entry.element.isConnected) return;
      }
      const items = [...view.items].sort((a, b) => a.element.compareDocumentPosition(b.element) & 4 ? -1 : 1);
      if (items.some((entry, index) => entry !== view.items[index])) setView({ ...view, items });
    });
    observer.observe(fallbackRef.current, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [view, fallbackRef]);
  const Context = prose ? ProseGroup : ImageGroup;
  return <Context.Provider value={context}>
    {children}
    <QuireImagePreview {...options} {...view?.options} items={view?.items.map(entry => entry.item) ?? []} open={!!view}
      actions={actions} finalFocusEl={() => trigger.current?.isConnected ? trigger.current : fallbackRef.current}
      index={view?.items.findIndex(entry => entry.item.id === view.id) ?? 0}
      onIndexChange={index => { if (view?.items[index]) setView({ ...view, id: view.items[index].item.id }); }}
      onOpenChange={next => { if (!next) { opened.current = false; setView(undefined); } }} />
  </Context.Provider>;
}
