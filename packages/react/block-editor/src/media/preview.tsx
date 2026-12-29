import { useState } from "react";
import type { Editor } from "@quirekit/core-react";
import { blockMediaPreview, localizeBlockEntries, type BlockMediaGallery } from "@quirekit/block-editor/controls";
import { QuireIcon, QuireIconButton, QuireImagePreview, useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";

/** @param props - The visible document's media snapshot. @returns A navigable gallery independent of the editor selection. */
export function MediaPreview({editor,gallery,close}: {editor: Editor; gallery: BlockMediaGallery; close: () => void}) {
  const t = useBlockCopy(), locale = useQuireKitLocale();
  const [index,setIndex] = useState(gallery.index);
  const {toolbar, portalTarget, finalFocus, download} = blockMediaPreview(editor,gallery);
  return <QuireImagePreview open index={index} onIndexChange={setIndex} onOpenChange={open => !open && close()}
    items={localizeBlockEntries(locale,gallery.items)} portalTarget={portalTarget}
    finalFocusEl={finalFocus} toolbar={toolbar}
    actions={() => <QuireIconButton label={t("下载图片")} variant="text" size="md" onClick={() => download(index,t("图片"))}>
      <QuireIcon name="download" size={20}/>
    </QuireIconButton>}/>;
}
