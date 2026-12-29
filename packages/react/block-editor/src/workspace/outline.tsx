import { useLayoutEffect, useRef, useState } from "react";
import { createReadingOutline, readBlockOutline, updateBlockOutline, type BlockEditorEvents } from "@quirekit/block-editor/controls";
import type { Editor } from "@quirekit/core-react";
import { QuireButton, QuireIcon, QuireIconButton } from "@quirekit/ui-react";
import { useBlockCopy } from "./copy";

/**
 * @param props - Active viewport and document session.
 * @returns Incremental heading links. Unmounting releases both scroll and transaction subscriptions.
 */
export function BlockOutline({editor, viewport, editable, collapse}: {
  editor: Editor; viewport: HTMLElement; editable: boolean; collapse: () => void;
}) {
  const t = useBlockCopy();
  const [headings, setHeadings] = useState(() => readBlockOutline(editor.state.doc));
  const latest = useRef(headings);
  const reading = useRef<ReturnType<typeof createReadingOutline> | null>(null);
  const [active, setActive] = useState<number>();

  useLayoutEffect(() => {
    /** @param event - Committed batch. Keep the cursor lookup bounded to visible headings. */
    function sync(event?: BlockEditorEvents["transaction"]) {
      if (event) {
        for (const transaction of [event.transaction, ...event.appendedTransactions]) {
          if (transaction.docChanged) latest.current = updateBlockOutline(latest.current, transaction);
        }
        setHeadings(latest.current);
      }
      if (!editable) return;
      const head = editor.state.pm.selection.head;
      const items = latest.current;
      let low = 0, high = items.length;
      while (low < high) {
        const mid = (low + high) >>> 1;
        if (items[mid]!.pos <= head) low = mid + 1;
        else high = mid;
      }
      setActive(items[low - 1]?.pos);
    }
    sync();
    if (!editable) reading.current = createReadingOutline({editor, viewport, headings: () => latest.current, activate:setActive});
    editor.on("transaction",sync);
    return () => {
      editor.off("transaction",sync);
      reading.current?.destroy();
      reading.current = null;
    };
  }, [editor, viewport, editable]);
  useLayoutEffect(() => { reading.current?.refresh(); }, [headings]);

  /** @param pos - Canonical heading boundary. */
  function navigate(pos: number) {
    if (editable) editor.chain().setTextSelection(pos + 1).focus().scrollIntoView().run();
    else {
      const id = editor.state.doc.nodeAt(pos)?.attrs.blockId;
      if (id) editor.commands.navigateBlockLink?.(id);
      reading.current?.navigate(pos);
    }
  }
  return <aside className="qk-block-editor__outline" aria-label={t("文档目录")}>
    <div className="qk-block-editor__outline-label">{t("文档目录")}
      <QuireIconButton inline className="qk-panel-close" label={t("收起目录")} onClick={collapse}><QuireIcon name="panelLeftClose"/></QuireIconButton>
    </div>
    <nav aria-label={t("章节")}>
      {headings.map(item => <QuireButton key={item.pos} variant="ghost" className="qk-block-editor__outline-item"
        style={{paddingInlineStart: item.level * 12}} aria-current={active === item.pos ? "location" : undefined}
        onClick={() => navigate(item.pos)}>{item.node.textContent || t("未命名标题")}</QuireButton>)}
      {!headings.length && <p className="qk-block-editor__empty-outline">{t("添加标题后，章节会显示在这里")}</p>}
    </nav>
  </aside>;
}
