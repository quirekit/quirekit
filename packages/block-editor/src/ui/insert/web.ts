import type { Editor } from "@quirekit/core";
import type { RichContentRequest } from "../../rich-content/types";
import { richContentOptions } from "../../resources/files";
import { readWebMetadata, webCardDomain } from "../../web-card/metadata";
import { blockWebContent, webLinkViews } from "./drafts";

const heights = [240,360,480,640].map(value => ({value:String(value),label:value+" px"}));

/**
 * @param editor - Owns the optional host resolver and available schema.
 * @param request - Exact insertion or replacement target.
 * @returns Local edits, source-bound metadata resolution and one canonical conversion.
 */
export function createBlockWebDraft(editor: Editor, request: RichContentRequest) {
  const {resolveWebCard} = richContentOptions(editor);
  const attrs = request.node?.attrs;
  const fields = {
    url:String(attrs?.url ?? ""),title:String(attrs?.title ?? ""),description:String(attrs?.description ?? ""),
    icon:String(attrs?.icon ?? ""),cover:String(attrs?.cover ?? ""),height:String(attrs?.height ?? 360),
    mode:request.kind === "embed" ? "preview" : "card"
  };
  const views = webLinkViews.filter(item => editor.state.schema.marks.link || item.value === "preview" || item.value === "card");
  const listeners = new Set<() => void>();
  let controller: AbortController | undefined;
  let error = "";
  let state = snapshot();

  /** @returns An immutable copy suitable for framework store subscriptions. */
  function snapshot() {
    const metadata = readWebMetadata({...fields,title:fields.title.trim(),description:fields.description.trim(),height:Number(fields.height)});
    return {...fields,metadata,domain:metadata ? webCardDomain(metadata) : "网页预览",error,busy:!!controller};
  }
  /** @param changes - The changed fields. Changing URL invalidates only the pending lookup. */
  function update(changes: Partial<typeof fields>): void {
    if (changes.url !== undefined && changes.url !== fields.url) {
      controller?.abort();
      controller = undefined;
      error = "";
    }
    Object.assign(fields,changes);
    state = snapshot();
    listeners.forEach(notify => notify());
  }
  /** @param notify - Read the next draft. @returns Release the outstanding lookup when its last view detaches. */
  function subscribe(notify: () => void): () => void {
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
      if (!listeners.size && controller) {
        controller.abort();
        controller = undefined;
        state = snapshot();
      }
    };
  }
  /** Only the host can read a URL. Manual edits made during the lookup take precedence. */
  async function resolve(): Promise<void> {
    if (!state.metadata || !resolveWebCard || controller) return;
    const original = state, url = state.metadata.url;
    const current = controller = new AbortController();
    error = "";
    update({});
    try {
      const result = await resolveWebCard(url,current.signal);
      if (current.signal.aborted) return;
      for (const key of ["title","description","icon","cover"] as const) {
        if (fields[key] === original[key] && result[key] !== undefined) fields[key] = result[key];
      }
    } catch {
      if (!current.signal.aborted) error = "网页信息读取失败，可以手动填写或重试";
    } finally {
      if (!current.signal.aborted) { controller = undefined; update({}); }
    }
  }
  /** @returns Content only when the current draft is both valid and ready. */
  function content() {
    if (!state.metadata || controller) return;
    return blockWebContent(request,state.mode,state.metadata);
  }
  return {
    views,heights,compactWidth:440,title:request.node ? "编辑网页" : "插入网页",submit:request.node ? "保存" : "插入",
    read:() => state,subscribe,update,resolve:resolveWebCard ? resolve : undefined,content
  };
}
