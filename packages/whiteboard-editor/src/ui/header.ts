import type { QuireKitMenuEntry } from "@quirekit/ui";
import type { WhiteboardControl } from "../board/types";
import type { WhiteboardDraftState } from "../draft/types";
import { whiteboardMessages } from "../locale/resolve";

/**
 * @param shell - The editor, which can be narrower than its window.
 * @param update - Move controls only when crossing the header breakpoint.
 * @returns Observer disposal, independent of the scene lifecycle.
 */
export function observeWhiteboardHeader(shell: HTMLElement, update: (compact: boolean) => void): () => void {
  let compact: boolean | undefined;
  /** @param width - Host width in CSS pixels, before any assistant sidebar. */
  function measure(width: number): void {
    const next = width <= 720;
    if (compact === next) return;
    compact = next;
    update(next);
  }
  measure(shell.clientWidth);
  const observer = new ResizeObserver(([entry]) => { if (entry) measure(entry.contentRect.width); });
  observer.observe(shell);
  return () => observer.disconnect();
}

/**
 * @param outlets - Mounted board controls, including the current file picker and permissions.
 * @param compact - The phone header owns navigation.
 * @param header - Headerless hosts keep the history controls at the canvas corner.
 * @param locked - Suppress editing controls in read-only sessions.
 * @param draft - A headerless draft shares its trigger with the utilities.
 * @returns One placement per tool, preserving the same command closure on rotation.
 */
export function whiteboardHeader(outlets: Record<string, WhiteboardControl[]>, compact: boolean, header: boolean, locked: boolean, draft: boolean) {
  const portals = { ...outlets };
  const history = compact && header && !locked ? outlets.history?.[0] : undefined;
  if (compact && header) delete portals.history;
  const utilities = (compact || (!header && draft)) && outlets.tools?.find(entry => entry.kind === "toolbar" && entry.utilities);
  const actions = new Map<string, () => void>();
  const entries: QuireKitMenuEntry[] = [];
  if (utilities && utilities.kind === "toolbar") {
    portals.tools = outlets.tools!.filter(control => control !== utilities);
    for (const item of utilities.items) {
      if (item.kind !== "command" || !item.action) continue;
      const value = "board:" + item.action;
      actions.set(value, item.execute);
      entries.push({ value, icon: item.icon, label: item.label, disabled: !!item.disabled });
    }
  }
  return { portals, history: history?.kind === "toolbar" ? history : undefined, entries, actions };
}

/**
 * @param files - Ordinary file and host plugin entries, omitted for headerless hosts.
 * @param utilities - The active board commands on small screens.
 * @param state - Inspected checkpoint, if one exists.
 * @param locale - Current editor language.
 * @param disabled - Whether modifying the stored record is forbidden.
 * @returns Menu rows and the localized trigger, without a second row of actions.
 */
export function whiteboardMenu(files: readonly QuireKitMenuEntry[], utilities: QuireKitMenuEntry[], state: WhiteboardDraftState | undefined,
  locale: string, disabled: boolean) {
  const text = whiteboardMessages(locale);
  const items: QuireKitMenuEntry[] = [];
  const candidate = state?.candidate;
  const pending = !!candidate && state.status !== "ready";
  const label = pending || (!files.length && candidate) ? text.draftOptions : files.length ? text.fileMenu : text.moreTools;
  /** @param group - Add a disabled divider only between non-empty groups. */
  function append(group: readonly QuireKitMenuEntry[]): void {
    if (!group.length) return;
    if (items.length) items.push({ kind:"separator", value:"divider:" + items.length, label:"" });
    items.push(...group);
  }
  const drafts: QuireKitMenuEntry[] = [];
  if (candidate) {
    const stamp = new Date(candidate.updatedAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
    if (state.status === "recovery") drafts.push({ value:"draft:resume", label:text.restoreDraft, icon:"history", disabled });
    const exportSource = files.some(item => item.value === "source");
    if (pending || !exportSource) drafts.push({ value:"draft:download", label:text.exportDraft, icon:"download",
      description: state.status === "conflict" ? text.recoveryConflict : stamp });
    drafts.push({ value:"draft:discard", label:text.discardDraft, icon:"trash", tone:"danger", disabled });
  }
  if (pending) append(drafts);
  append(utilities);
  append(files);
  if (!pending) append(drafts);
  /** @param value - Selected shared command. @param handlers - Host events and local dialog trigger. */
  function activate(value: string, handlers: {
    restore: () => void;
    download: () => void;
    discard: () => void;
    select: (key: string) => void;
  }): void {
    if (value === "draft:resume") handlers.restore();
    else if (value === "draft:download") handlers.download();
    else if (value === "draft:discard") handlers.discard();
    else handlers.select(value);
  }
  return { items, label, pending, activate, icon: pending || (!files.length && !utilities.length) ? "fileClock" : files.length ? "menu" : "moreHorizontal" };
}
