import { createQuireAiBlockDocumentSdk, type QuireAiBlockDocument, type QuireAiTextBlock } from "@quirekit/ai-runtime/blocks";
import type { Editor } from "@quirekit/core";
import { closeHistory, type Node } from "@quirekit/pm";
import { v4 as uuidv4 } from "uuid";

/**
 * Adapts canonical text blocks to the shared SDK. A request never resolves its
 * selection from live focus after switching to the conversation.
 * @param editor Document owner.
 * @param needsReview Current authorization preference for each write.
 * @param documentKey Stable host identity for persisted conversations, when provided.
 * @returns Disposable SDK for the shared assistant panel.
 */
export function createBlockAiDocument(editor: Editor, needsReview: () => boolean, documentKey?: string) {
  let current: Node | undefined;
  let version = 0;
  const identities = new WeakMap<Node, string>();
  const positions = new Map<string, number>();
  const owners = new Map<number, string>();
  let blocks: QuireAiTextBlock[] = [];

  /** @returns Revision and position map, built only on demand when the document changes. */
  function revision(): string {
    const doc = editor.state.doc;
    if (doc === current) return String(version);
    current = doc;
    blocks = [];
    positions.clear();
    owners.clear();
    doc.descendants((node, position) => {
      if (!node.isTextblock) return !node.isAtom;
      // A pasted copy can share an immutable node with another occurrence.
      const previous = identities.get(node);
      const key = previous && !positions.has(previous) ? previous : uuidv4();
      if (!previous) identities.set(node, key);
      positions.set(key, position + 1);
      owners.set(position + 1, key);
      // Inline objects can have non-text widths. Neither expose their source nor replace them as text.
      let writable = true;
      node.forEach(child => { if (!child.isText) writable = false; });
      blocks.push({ key, role: node.type.name, text: node.textBetween(0, node.content.size, "", "\uFFFC"), writable });
      return false;
    });
    return String(++version);
  }
  const source: QuireAiBlockDocument = {
    identity: editor,
    isOpen: () => !editor.isDestroyed,
    isEditable: () => !editor.isDestroyed && editor.isEditable,
    revision,
    blocks() { revision(); return blocks; },
    captureSelection() {
      const { empty, $anchor, $head } = editor.state.pm.selection;
      if (empty || !$anchor.parent.isTextblock || !$head.parent.isTextblock) return null;
      revision();
      const start = owners.get($anchor.start()), end = owners.get($head.start());
      if (!start || !end) return null;
      return { anchor: { key: start, offset: $anchor.parentOffset }, head: { key: end, offset: $head.parentOffset } };
    },
    replace(edit) {
      if (!source.isEditable() || revision() !== edit.revision) return false;
      const start = positions.get(edit.key);
      if (start === undefined) return false;
      const accepted = editor.commands.command(({ tr, dispatch }) => {
        if (!dispatch || tr.doc !== current) return false;
        closeHistory(tr);
        tr.insertText(edit.text, start + edit.from, start + edit.to);
        return tr.docChanged;
      });
      if (!accepted || editor.state.doc === current) return false;
      const changed = editor.state.doc.nodeAt(start - 1);
      if (changed?.isTextblock) identities.set(changed, edit.key);
      return true;
    }
  };
  const sdk = createQuireAiBlockDocumentSdk(source, {
    documentId: documentKey ?? uuidv4(),
    authorizeWrite: () => !source.isEditable() ? "deny" : needsReview() ? "approve" : "direct"
  });
  return { ...sdk, instructions: () => sdk.instructions };
}
