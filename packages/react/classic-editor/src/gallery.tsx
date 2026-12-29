import { QuireImagePreview, QuireLocaleProvider } from "@quirekit/ui-react";
import { EditorTaskDialog } from "@quirekit/editor-ui-react";
import type { ClassicEditorImageGalleryProps } from "./types";

/** @param props - Resolved document resources. @returns Viewer with original document indices through asynchronous loads. */
export function ClassicEditorImageGallery({ items, show, activeIndex, lang, themeRoot, onClose, onIndexChange, actions }: ClassicEditorImageGalleryProps) {
  const loaded = items.flatMap((item, index) => item.status === "ready" && item.url ?
    [{ index, item, image: { id:item.id, src:item.url, alt:item.altText, title:item.label,
      ...item.background && {background:item.background} } }] : []);
  const index = loaded.findIndex(entry => entry.index === activeIndex);
  const en = lang?.startsWith("en");
  if (show && index < 0) return <EditorTaskDialog title={items[activeIndex]?.label ?? (en ? "Image" : "图片")}
    show themeRoot={themeRoot} onClose={onClose}>
    <p role="status">{items[activeIndex]?.status === "loading" ? en ? "Loading image…" : "正在加载图片…" : en ? "Image unavailable" : "图片不可用"}</p>
  </EditorTaskDialog>;
  return <QuireLocaleProvider locale={en ? "en" : "zh-CN"}>
    <QuireImagePreview items={loaded.map(entry => entry.image)} open={show} index={Math.max(index,0)} portalTarget={themeRoot}
      onOpenChange={open => { if (!open) onClose(); }} onIndexChange={next => {
        const entry = loaded[next];
        if (entry) onIndexChange(entry.index);
      }} actions={({ index: current }) => {
        const entry = loaded[current];
        return entry && actions?.(entry.item, entry.index);
      }} />
  </QuireLocaleProvider>;
}
