import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref, type RefObject } from "react";
import { QuireButton, QuireCommentDraft, QuireDrawerContent, QuireDrawerRoot, QuireIcon, QuireIconButton } from "@quirekit/ui-react";
import { useMsfeState } from "@quirekit/msfe-react";
import { commentsState, getComments } from "@quirekit/msfe-comments";
import type { MsfeEditor, SourceAnchor } from "@quirekit/msfe-core";
import { EditorSelection } from "@quirekit/md-editor/controls";
import { adjacentComment, commentAuthor, commentCardModel, commentGroups, commentListPresentation, commentRailFits, documentCommentCards, focusDocumentComment,
  commentSequence, mdCommentsMessages, type MdCommentCardModel, type MdCommentsOptions } from "@quirekit/md-editor-comments/controls";
import { useMdControls } from "../controls/context";
import type { MdCommentsHandle, MdEditorProps } from "../types";
import { CommentRail } from "./rail";
import { CommentCard } from "./card";

/** @param props - Source controller and measured layout. @returns Positioned threads, the review list and document-wide discussions. */
export function Comments({ editor, root, options, ref, width, fixed, reserve, mentions, reading }: {
  editor: MsfeEditor; root: RefObject<HTMLElement | null>; options: MdCommentsOptions; ref: Ref<MdCommentsHandle>;
  width: number; fixed: boolean; reserve: (side: boolean) => void; mentions: MdEditorProps["mentions"]; reading: boolean;
}) {
  const { locale, mobile } = useMdControls(), labels = mdCommentsMessages[locale];
  const owner = getComments(editor)!;
  const snapshot = useMsfeState(editor, { select: state => commentsState.read(state) });
  const cards = useMemo(() => owner.threads().map(view => commentCardModel(view, options, labels.documentCommentQuote,
    position => editor.state.doc.lineAt(position).number)), [owner, snapshot, options, labels, editor]);
  const [open, setOpen] = useState(false), [draft, setDraft] = useState<SourceAnchor>(), [whole, setWhole] = useState(false);
  const documentSection = useRef<HTMLElement>(null);
  const listRoot = useRef<HTMLDivElement>(null);
  const [railVisible, setCommentRailVisible] = useState(true);
  const sequence = useMemo(() => commentSequence(cards), [cards]);
  const range = draft?.getRange(), active = snapshot?.active ?? null;
  const slots = useMemo(() => range ? [...sequence, { id: "draft", from: range.from }].sort((a,b) => a.from - b.from) : sequence,
    [sequence, range?.from]);
  const railAvailable = fixed && !mobile && commentRailFits(width, options.sideMinWidth);
  const presentation = commentListPresentation({ railAvailable, narrow: mobile, reading });
  // Reading hides annotations but retains the reserved column so switching projections does not reflow the page.
  const reserved = railAvailable && ((open && presentation === "dock") || (railVisible && !!slots.length));
  const side = reserved && !reading, sheet = presentation === "sheet";
  const sectioned = options.documentComments === "end" && !reading;
  const author = owner.writable() && options.user ? commentAuthor(options.user, options) : undefined;
  const people = mentions ? { mentions } : {};

  useLayoutEffect(() => { reserve(reserved); }, [reserve, reserved]);
  useLayoutEffect(() => () => reserve(false), [reserve]);
  useEffect(() => () => draft?.release(), [draft]);
  useEffect(() => {
    // Selection moves only query the range index. Cards rebuild solely for a new comments state.
    return editor.subscribeState({ select: state => state.selection, equal: (a,b) => a.eq(b), change: () => queueMicrotask(() => {
      if (editor.scope.disposed) return;
      const id = owner.threadsAt(editor.state.selection.main.head)[0] ?? null;
      if (owner.active() !== id) owner.activate(id);
    }) });
  }, [editor, owner]);
  useEffect(() => {
    if (!active) return;
    const doc = editor.element.ownerDocument;
    /** @param event - Keep keyboard and overlay actions on the active thread. */
    function outside(event: PointerEvent) {
      const el = event.target;
      if (el instanceof Element && !editor.element.contains(el) && !el.closest('[data-md-comment], [role="toolbar"], [role="dialog"], [role="menu"], [role="listbox"]')) owner.activate(null);
    }
    doc.addEventListener("pointerdown", outside, true);
    return () => doc.removeEventListener("pointerdown", outside, true);
  }, [active, editor, owner]);
  /** @param id - Thread identity. @param scroll - Explicit previous/next navigation. */
  function activate(id: string, scroll = false) {
    const anchor = cards.find(card => card.id === id)?.view.range;
    owner.activate(id);
    if (!anchor) return;
    editor.setSelection(EditorSelection.single(anchor.from));
    if (scroll || !side || open) editor.scrollTo(anchor.from);
  }
  /** @param direction - Previous or next unresolved thread. */
  function step(direction: 1 | -1) {
    const id = adjacentComment(sequence, active, editor.state.selection.main.head, direction);
    if (id) activate(id, true);
  }
  /** Open a draft at the host-selected document discussion surface. */
  function documentComment() {
    if (!owner.writable()) return;
    if (!sectioned) { setOpen(true); setWhole(true); return; }
    setOpen(false);
    focusDocumentComment(documentSection.current);
  }
  useImperativeHandle(ref, () => ({
    comment() {
      if (!owner.writable()) return false;
      setCommentRailVisible(true);
      setDraft(editor.captureAnchor(editor.state.selection.main)); setOpen(!railAvailable); return true;
    },
    comments: () => setOpen(true), documentComment, commentStep: step, setCommentRailVisible,
  }));
  /** @param card - Thread data. @param plain - Discussion row after the document. @returns Shared card and actual controller actions. */
  function render(card: MdCommentCardModel, plain = false) {
    return <CommentCard key={card.id} card={card} plain={plain} owner={owner} sequence={sequence} active={card.id === active}
      activate={activate} step={step} mentions={mentions} />;
  }
  const selectionDraft = author && range && <QuireCommentDraft author={author} {...people} onCancel={() => setDraft(undefined)}
    quote={editor.state.sliceDoc(range.from, Math.min(range.to, range.from + 200))} onSubmit={(body, people) => {
      const target = draft?.getRange();
      if (!target) return;
      const result = owner.add({ body, mentions: people }, target);
      if (result.ok) { setDraft(undefined); owner.activate(result.id); }
    }} />;
  const documentDraft = author && <QuireCommentDraft {...people} {...(sectioned ? {
    variant: "plain" as const, autofocus: false, placeholder: labels.documentCommentPlaceholder,
  } : { author, quote: labels.documentComments, onCancel: () => setWhole(false) })} onSubmit={(body, people) => {
    const result = owner.addDocument({ body, mentions: people });
    if (result.ok) { owner.activate(result.id); setWhole(false); }
  }} />;
  const list = open && <div className="md-editor__comment-list" ref={listRoot}>
    {selectionDraft}
    {author && !whole && <QuireButton className="justify-self-start" size="sm" variant="outline" leading={<QuireIcon name="messageSquarePlus" />}
      onClick={documentComment}>{labels.addDocumentComment}</QuireButton>}
    {whole && documentDraft}
    {!draft && !whole && !cards.length && <p className="md-editor__comment-empty">{labels.noComments}</p>}
    {commentGroups(cards, { document: labels.documentComments, orphaned: labels.orphanedComments, resolved: labels.resolvedComments }).map(group =>
      <section key={group.key} className="md-editor__comment-group" aria-label={group.title || labels.comments}>
        {group.title && <h3 className="md-editor__comment-group-title">{group.title}</h3>}
        {group.cards.map(card => render(card))}
      </section>)}
  </div>;
  const all = useMemo(() => documentCommentCards(cards), [cards]);
  return <>
    {sectioned && (!!all.length || author) && <section className="md-editor__document md-editor__document-comments qk-layout-panel"
      ref={documentSection} aria-label={labels.documentComments}>
      {!!all.length && <><h2 className="md-editor__document-comments-title">{labels.documentComments}</h2>
        <div className="md-editor__document-comments-list qk-layout-field-tight">{all.map(card => render(card, true))}</div></>}
      {documentDraft}
    </section>}
    {side && <aside className="md-editor__comments" aria-label={labels.comments}>
      {open ? <section className="md-editor__comment-dock" aria-label={labels.comments}>
        <header className="md-editor__comment-dock-header">
          <h2 className="md-editor__comment-dock-title">{labels.comments}</h2>
          <QuireIconButton className="qk-panel-close" inline label={labels.closeComments} onClick={() => setOpen(false)}>
            <QuireIcon name="close" size={16} />
          </QuireIconButton>
        </header>
        <div className="md-editor__comment-dock-body">{list}</div>
      </section> : <CommentRail root={root} editor={editor} slots={slots} render={id => {
        const card = cards.find(item => item.id === id);
        return id === "draft" ? selectionDraft : card && render(card);
      }} />}
    </aside>}
    {!side && open && <QuireDrawerRoot open side={sheet ? "bottom" : "end"} modal={sheet}
      initialFocusEl={() => listRoot.current?.querySelector<HTMLTextAreaElement>(".qk-comment-draft textarea") ?? null} onOpenChange={value => {
      if (!value) { setOpen(false); setDraft(undefined); setWhole(false); }
    }}><QuireDrawerContent title={labels.comments} size="small" showBackdrop={sheet}>{list}</QuireDrawerContent></QuireDrawerRoot>}
  </>;
}
