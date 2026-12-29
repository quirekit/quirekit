import type { MindMapEditorCommand, MindMapOutlineEntry } from "@quirekit/mind-map-simple";
import { findMindEditorTopics } from "../outline";
import { mindComposingKey, mindOutlineIntent } from "./keys";
import type { MindOutlineOwner, MindOutlineState } from "./types";

const pageSize = 100;

/** @returns One panel's initial search, expansion and editing state. */
export function initialMindOutline(): MindOutlineState {
  return {entries:[],expanded:[],renaming:null,draft:"",query:"",matches:[],page:0,current:-1,hidden:false};
}

/** @param state - Shared cursor. @returns Bounded render slice and one-based page labels. */
export function mindOutlinePage(state: MindOutlineState) {
  const start = state.page * pageSize;
  return {pageSize,results:state.matches.slice(start,start+pageSize),position:(state.current+1)+" / "+state.matches.length};
}

/**
 * @param owner - Mounted tree, domain editor and fallback context commands.
 * @param publish - Host state notification.
 * @returns The outline's search, keyboard and inline editing interactions. No document subscription survives disposal.
 */
export function createMindOutline(owner: MindOutlineOwner,publish: (state: MindOutlineState) => void) {
  let state = initialMindOutline(), editor: MindOutlineOwner["editor"] | undefined;
  let version: number | undefined, intent = 0, request = 0;
  let added: string | null = null;
  const byId = new Map<string,MindMapOutlineEntry>();
  const active = () => editor === owner.editor;
  const ready = () => active() && !owner.editor.getState().busy && !owner.editor.getState().composing;
  const writable = () => ready() && !owner.editor.getState().readOnly;
  /** @param patch - Change only panel-local fields, preserving the document index. */
  function update(patch: Partial<MindOutlineState>) {
    state = {...state,...patch};
    publish(state);
  }
  /** @param revision - Source revision; viewport and selection updates must not rebuild the index. */
  function refresh(revision: number) {
    if (!active()) {
      intent++; request++; added = null;
      editor = owner.editor; version = undefined;
      state = initialMindOutline(); byId.clear();
    }
    if (version === revision || !ready()) return;
    try {
      const entries = owner.editor.getOutline();
      const matches = findMindEditorTopics(entries,state.query);
      const expanded = version === undefined ? entries.filter(entry => entry.parentId === null).map(entry => entry.id) : state.expanded;
      byId.clear();
      for (const entry of entries) byId.set(entry.id,entry);
      version = revision;
      update({entries,matches,expanded,page:Math.min(state.page,Math.max(0,Math.ceil(matches.length/pageSize)-1)),
        current:Math.min(state.current,matches.length-1)});
      if (added) { const id = added; added = null; rename(id); }
    } catch (reason) { owner.report(reason); }
  }
  /** @param id - Target whose ancestor chain must be expanded before focus. */
  function showRow(id: string) {
    const expanded = new Set(state.expanded);
    for (let parent = byId.get(id)?.parentId; parent; parent = byId.get(parent)?.parentId) expanded.add(parent);
    if (expanded.size !== state.expanded.length) update({expanded:[...expanded]});
  }
  /** @param action - Focus work after the host has committed its new rows. */
  function afterRender(action: (tree: HTMLElement) => void) {
    const ticket = ++intent;
    owner.tree?.ownerDocument.defaultView?.requestAnimationFrame(() => {
      if (ticket === intent && active() && owner.tree?.isConnected) action(owner.tree);
    });
  }
  /** @param id - A surviving row after edit, movement or deletion. */
  function focusRow(id?: string | null) {
    if (!id) return;
    showRow(id);
    afterRender(tree => {
      const value = CSS.escape(id);
      (tree.querySelector<HTMLElement>(`[role="button"][data-value="${value}"]`) ??
        tree.querySelector<HTMLElement>(`[role="treeitem"][data-value="${value}"]`))?.focus();
    });
  }
  /** @param id - The topic to edit using the same command history as the canvas. */
  function rename(id?: string | null) {
    if (!id || !writable()) return;
    const entry = byId.get(id);
    if (!entry) return;
    showRow(id);
    update({renaming:id,draft:entry.text});
    intent++;
  }
  /** @param field - Only a committed editor field can claim focus, including newly mounted branches. */
  function renameField(field: unknown) {
    if (!field || field === owner.tree?.ownerDocument.activeElement) return;
    // Let the context menu release its focus trap before focusing the new input.
    afterRender(tree => {
      const input = tree.querySelector<HTMLInputElement>("[data-qk-outline-rename]");
      if (input && input === field) { input.focus(); input.select(); }
    });
  }
  /** Publish once even when the Enter key removes the field and triggers blur. */
  function commit() {
    const {renaming:id,draft} = state;
    if (!id || !active()) return;
    update({renaming:null,draft:""});
    const entry = byId.get(id);
    if (!writable() || !entry || draft === entry.text) return focusRow(id);
    const ticket = ++intent;
    void owner.editor.setTopicText(id,draft).catch(reason => { if (active()) owner.report(reason); })
      .then(() => { if (active() && ticket === intent) focusRow(id); });
  }
  /** @param command - One structure or history action. @returns Completion of the shared editor command. */
  async function run(command: MindMapEditorCommand) {
    if (!writable()) return;
    const instance = owner.editor, ticket = ++intent, all = state.entries;
    const selected = instance.getState().selectedId;
    const at = command === "remove" ? all.findIndex(item => item.id === selected) : -1;
    const removed = all[at], above = removed && all.slice(0,at).reverse().find(item => item.parentId === removed.parentId);
    try {
      await instance.execute(command,{editText:false});
      if (!active() || ticket !== intent) return;
      const fallback = above?.id ?? removed?.parentId;
      if (fallback) instance.select(fallback,false);
      const id = instance.getState().selectedId;
      // The editor publishes a new source before its adapter commits the row.
      if ((command === "add-child" || command === "add-sibling") && id) {
        if (byId.has(id) && writable()) rename(id);
        else added = id;
      } else focusRow(id);
    } catch (reason) { if (active()) owner.report(reason); }
  }
  /** @param id - Tree or search target. @returns Completion of the latest reveal request. */
  async function reveal(id: string) {
    if (!ready()) return;
    const ticket = ++request;
    try {
      const visible = await owner.editor.reveal(id,false);
      if (active() && ticket === request) update({hidden:!visible,current:state.matches.findIndex(entry => entry.id === id)});
    } catch (reason) { if (active()) owner.report(reason); }
  }
  /** @param direction - Search direction. @returns The chosen result, wrapping across page boundaries. */
  async function step(direction: 1 | -1) {
    const {matches,current} = state;
    if (!matches.length || !ready()) return;
    const index = current < 0 ? (direction < 0 ? matches.length-1 : 0) : (current+direction+matches.length)%matches.length;
    update({page:Math.floor(index/pageSize)});
    await reveal(matches[index]!.id);
  }
  return {refresh,rename,renameField,reveal,run,commit,step,
    /** @param expanded - Branch IDs managed by the tree. */
    expand(expanded: string[] = []) { update({expanded}); },
    /** @param draft - Uncommitted inline field value. */
    draft(draft: string) { update({draft}); },
    /** @param query - New literal query. */
    search(query: string) { request++; update({query,matches:findMindEditorTopics(state.entries,query),page:0,current:-1,hidden:false}); },
    /** @param page - One-based user selection. */
    page(page: number) { update({page:page-1}); },
    /** @param event - Capture the target before displaying its context actions. */
    prepare(event: MouseEvent) {
      const id = (event.target as Element).closest<HTMLElement>('[role="treeitem"]')?.dataset.value;
      if (id && ready() && id !== owner.editor.getState().selectedId) owner.editor.select(id,false);
    },
    /** @param value - Canvas action or local editing intent. */
    context(value: string) {
      if (value === "edit-text") rename(owner.editor.getState().selectedId);
      else if (value === "add-child" || value === "add-sibling") void run(value);
      else owner.command(value);
    },
    /** @param event - Commands take priority over the tree's own navigation only when applicable. */
    treeKey(event: KeyboardEvent) {
      const action = mindOutlineIntent(event,owner.editor.getState());
      if (!action) return;
      event.preventDefault(); event.stopPropagation();
      if (action === "rename") rename(owner.editor.getState().selectedId);
      else void run(action);
    },
    /** @param event - Native composition stays in the inline field. */
    renameKey(event: KeyboardEvent) {
      event.stopPropagation();
      if (mindComposingKey(event)) return;
      if (event.key === "Enter") { event.preventDefault(); commit(); }
      if (event.key === "Escape") {
        event.preventDefault(); const id = state.renaming;
        update({renaming:null,draft:""}); focusRow(id);
      }
    },
    /** @param event - Search submission. */
    searchKey(event: KeyboardEvent) {
      if (event.key === "Enter" && !mindComposingKey(event)) { event.preventDefault(); void step(event.shiftKey ? -1 : 1); }
    },
    /** @param event - Escape returns to the document without discarding the query. */
    panelKey(event: KeyboardEvent) {
      event.stopPropagation();
      if (event.key === "Escape" && !mindComposingKey(event)) { event.preventDefault(); owner.editor.focus(); }
    },
    /** Invalidate outstanding commands immediately on unmount. */
    dispose() { intent++; request++; editor = undefined; }
  };
}
