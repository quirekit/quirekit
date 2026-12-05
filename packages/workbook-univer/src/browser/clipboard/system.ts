import { isGridClipboardImage, preferGridClipboardImage } from "./image";
import { markGridNativeClipboard, readGridNativeClipboardItem, readGridNativeCopy, workbookGridClipboardMime } from "./native-copy";
import { gridClipboardLimit } from "./payload";
import type { GridClipboardContent } from "./types";

const webQuireClipboard = "web " + workbookGridClipboardMime;

/** @param owner - Document owning the clipboard transfer. @param payload - Native text and typed payload.
 * @param allowPlainText - Whether losing the typed metadata is acceptable. */
export async function writeGridSystemClipboard(owner: Document, payload: { data: string; text: string }, allowPlainText: boolean): Promise<void> {
  const browser = owner.defaultView, clipboard = browser?.navigator.clipboard, Item = browser?.ClipboardItem;
  if (!clipboard) throw new Error("浏览器未提供剪贴板访问，请在网格内使用复制或粘贴快捷键。");
  if (Item && typeof clipboard.write === "function" && typeof clipboard.read === "function") {
    const html = markGridNativeClipboard(owner, payload);
    await clipboard.write([new Item({
      "text/plain": new Blob([payload.text], { type: "text/plain" }),
      "text/html": new Blob([html], { type: "text/html" }),
      ...(Item.supports?.(webQuireClipboard) && { [webQuireClipboard]: new Blob([payload.data], { type: workbookGridClipboardMime }) })
    })]);
  } else {
    if (!allowPlainText) throw new Error("请在网格内使用复制或剪切快捷键。");
    await clipboard.writeText(payload.text);
  }
}

/** @param owner - Document owning the keyboard or menu. @param allowImage - Whether this action accepts a raster.
 * @returns The clipboard representation the grid can paste. */
export async function readGridSystemClipboard(owner: Document, allowImage = false): Promise<GridClipboardContent> {
  const browser = owner.defaultView, clipboard = browser?.navigator.clipboard;
  if (!clipboard) throw new Error("浏览器未提供剪贴板访问，请在网格内使用复制或粘贴快捷键。");
  if (!browser.ClipboardItem || !clipboard.read) return { data: "", text: await clipboard.readText() };
  const items = await clipboard.read();
  const imageItem = allowImage ? items.find(entry => entry.types.some(isGridClipboardImage)) : undefined;
  const item = items.find(entry => entry.types.includes("text/plain") || entry.types.includes(webQuireClipboard)) ?? imageItem;
  if (!item) throw new Error("剪贴板没有可粘贴的单元格。");
  const text = item.types.includes("text/plain") ? await (await item.getType("text/plain")).text() : "";
  if (item.types.includes(webQuireClipboard)) {
    const payload = await item.getType(webQuireClipboard);
    if (payload.size > gridClipboardLimit) throw new Error("剪贴板内容超过单次粘贴范围。");
    return { data: await payload.text(), text };
  }
  if (!imageItem) return { data: await readGridNativeClipboardItem(owner, item, text), text };
  const htmlBlob = item.types.includes("text/html") ? await item.getType("text/html") : undefined;
  if (htmlBlob && htmlBlob.size > gridClipboardLimit) return { data: "", text };
  const html = await htmlBlob?.text() ?? "";
  const data = readGridNativeCopy(owner, html, text);
  if (!preferGridClipboardImage(data, text, html)) return { data, text };
  return { data, text, image: await imageItem.getType(imageItem.types.find(isGridClipboardImage)!) };
}
