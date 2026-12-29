import type { SealLibraryItem } from "@quirekit/seal";
import type { EditorSealLibraryAction } from "./types";

/** @param locale - Host workspace language. @param items - Persisted appearances.
 * @param describe - Optional host binding summary.
 * @returns Labels, source records, and presentation shared by the two native galleries. */
export function editorSealGallery(locale:string, items:readonly SealLibraryItem[], describe?:(item:SealLibraryItem)=>string|undefined) {
  const zh = locale === "zh-CN";
  return {
    label:zh ? "我的签名与印章" : "My signatures and seals",
    signature:zh ? "创建签名" : "Create signature",
    seal:zh ? "制作印章" : "Make seal",
    empty:zh ? "还没有签名或印章，先创建一个。" : "No signatures or seals yet.",
    byId:new Map(items.map(item => [item.id,item])),
    cards:items.map(item => {
      const kind = item.kind === "seal" ? zh ? "印章" : "Seal" : zh ? "签名" : "Signature";
      const extra = describe?.(item);
      return {value:item.id,label:item.name,description:extra ? `${kind} · ${extra}` : kind};
    }),
    title:(name:string) => zh ? `${name}的操作` : `Actions for ${name}`,
    menu:(extra:readonly EditorSealLibraryAction[] = [], edit=true, remove=true) => [
      ...edit ? [{value:"edit",label:zh ? "编辑" : "Edit",icon:"edit" as const}] : [],
      ...extra.map(action => ({value:"host:" + action.value,label:action.label,disabled:action.disabled})),
      ...remove ? [{value:"remove",label:zh ? "删除" : "Delete",icon:"trash" as const,tone:"danger" as const}] : []
    ]
  };
}
