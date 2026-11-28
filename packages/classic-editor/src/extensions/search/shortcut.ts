import { resolveEditorUISearchShortcut } from "@quirekit/editor-ui/vue/search";
import type { ClassicEditorRenderContext } from "@classic/types";
import { selectClassicSearchMatch } from "./query";
import type { ClassicSearchSession } from "./session";
import type { ClassicSearchMode } from "./types";

/**
 * Takes over the browser find shortcuts for one Classic root.
 *
 * The editor keymap only sees keys while the editor has focus; this capture
 * listener also covers focus in the ribbon, the search card, or the page body,
 * so neither the native find bar nor browser history opens over the canvas.
 * Focus inside another root or unrelated page content keeps the browser behaviour.
 *
 * @param readContext - Reads the latest mounted product context.
 * @param session - Root-local search session.
 * @returns Listener cleanup.
 */
export function installClassicSearchShortcut(
  readContext: () => ClassicEditorRenderContext,
  session: ClassicSearchSession
): () => void {
  const ownerDocument = readContext().ownerDocument;
  const mac = /Mac|iPhone|iPad/u.test(ownerDocument.defaultView?.navigator.platform ?? "");

  /**
   * Opens the card in a mode.
   *
   * @param mode - Requested mode.
   * @returns Whether a host accepted the request.
   */
  const open = (mode: ClassicSearchMode): boolean =>
    session.open(readContext().editor, mode, ownerDocument);

  /**
   * Moves to an adjacent match, opening the card first so highlights stay dismissible.
   *
   * @param direction - Navigation direction.
   * @returns Whether the shortcut was handled.
   */
  const navigate = (direction: "next" | "previous"): boolean => {
    if (!session.state.open && !open("find")) return false;
    if (session.state.findText.length > 0) {
      selectClassicSearchMatch(readContext().editor, session.state, { kind: direction });
    }
    return true;
  };

  const handleKeydown = (event: KeyboardEvent): void => {
    const action = resolveEditorUISearchShortcut(event, mac);
    if (action === null) return;
    const context = readContext();
    const target = event.target;
    const owned = target === ownerDocument.body
      || target === ownerDocument.documentElement
      || (target instanceof Node && context.root.contains(target));
    if (!owned) return;
    if (event.key === "F3" && event.shiftKey && target instanceof Node && context.editor.view.dom.contains(target)) return;
    const handled = action === "next" || action === "previous" ? navigate(action) : open(action);
    if (!handled) return;
    event.preventDefault();
    event.stopPropagation();
  };
  ownerDocument.addEventListener("keydown", handleKeydown, true);
  return () => ownerDocument.removeEventListener("keydown", handleKeydown, true);
}
