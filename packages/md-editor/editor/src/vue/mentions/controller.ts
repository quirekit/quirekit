import { insertMdDocumentLink, insertMdMention } from "../../commands/portable";
import type { MdEditorLocale } from "../../types";
import type { mdEditorMessages } from "../messages";
import { SuggestionController } from "@quirekit/suggestion";
import type { MsfeEditor, SourceAnchor } from "@quirekit/msfe-core";
import type { MdMention, MdMentionSource } from "../../commands/types";
import { resolveMdMentions } from "./provider";

/** @param source - Host contacts available to the current task. @returns Native suggestion lifetime with request cancellation. */
export function createMdPeoplePicker(source: () => MdMentionSource) {
  return new SuggestionController<SourceAnchor, MdMention>({
    providers: [{ id: "contacts", group: "contacts", trigger: "mention",
      /** @param request - Shared request correlation and abort signal. @returns Valid host actions. */
      async provide(request) {
      return (await resolveMdMentions(source(), request)).map(item => ({ id: item.id, label: item.label, action: item }));
    } }],
    overlay: {
      /** The containing public Menu already owns this mounted surface. */ open() {},
      /** Surface unmount releases focus and source intent at the product boundary. */ release() {},
    },
  });
}

/**
 * @param controller - Scope of one contact picker.
 * @param editor - Source owner.
 * @param anchor - Captured insertion request.
 * @param query - Committed search text.
 * @returns Whether the captured target remains open for edits.
 */
export function startMdPeoplePicker(controller: ReturnType<typeof createMdPeoplePicker>, editor: MsfeEditor, anchor: SourceAnchor, query: string): boolean {
  if (!anchor.target() || editor.state.readOnly) return false;
  controller.start({ root: editor.element, trigger: { kind: "mention", text: "@" }, query,
    target: { id: "mention", generation: editor.revision, bookmark: anchor }, restoreFocus() {} });
  return true;
}

/** @param state - Current provider results. @returns Accessible entries for the shared listbox. */
export function mdPeopleItems(state: ReturnType<typeof createMdPeoplePicker>["state"]) {
  return state.results.map(row => ({ value: row.result.id, label: row.result.label,
    ...(row.result.action.description ? { description: row.result.action.description } : {}) }));
}

/** @param text - Product language. @param documents - Whether linking a document or mentioning a person. @returns Catalog labels. */
export function mdPeopleLabels(text:typeof mdEditorMessages[MdEditorLocale],documents:boolean) {
  return documents
    ? { title:text.documentLink,search:text.searchDocuments,empty:text.noDocuments,loading:text.loadingDocuments,failed:text.failedDocuments }
    : { title:text.mention,search:text.searchPeople,empty:text.noPeople,loading:text.loadingPeople,failed:text.failedPeople };
}

/**
 * @param editor - Active document.
 * @param anchor - Tracked source trigger.
 * @param item - Resolved host choice.
 * @param documents - Link a document instead of mentioning a person.
 * @returns Whether a transaction replaced the original trigger.
 */
export function insertMdChoice(editor:MsfeEditor,anchor:SourceAnchor,item:MdMention,documents:boolean):boolean {
  const target = anchor.target();
  return !!target && editor.run(documents ? insertMdDocumentLink(item) : insertMdMention(item),target).ok;
}

/** @param source - Host provider with cancellation. @returns Optional comment-composer lookup. */
export function mdCommentLookup(source: MdMentionSource | undefined) {
  return source ? (query:string) => resolveMdMentions(source,{query,signal:new AbortController().signal}) : undefined;
}
