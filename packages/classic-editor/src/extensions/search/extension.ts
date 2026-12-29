import { classicGroups } from "../../preset/builtin/contributions/structure";
import { ClassicSearchModel } from "./model";
import type {} from "@quirekit/view/mounted-services";
import type {
  ClassicEditorActionDefinition,
  ClassicEditorWorkspaceWidgetContribution
} from "@classic/types";
import { createClassicEditorRibbonAction } from "../surfaces";
import { documentSearchText as classicSearchText } from "@quirekit/editor-ui/controls";
import { mountClassicSearchProvider } from "./panel";
import { getClassicSearchSession } from "./session";

/** Opens the find panel from the Home ribbon. */
const openSearchAction: ClassicEditorActionDefinition = {
  id: "search.open",
  label: classicSearchText.title,
  icon: "search",
  group: "search",
  order: 191,
  shortcut: "Ctrl/⌘+F",
  run: ({ editor, ownerDocument }) => getClassicSearchSession(editor).open(editor, "find", ownerDocument)
};

/** Classic find and replace: Home entry, shortcuts, and the unique Workspace Panel. */
export const ClassicEditorSearch = ClassicSearchModel.extend({
  /**
   * Opens find on Mod-f and replace on Ctrl-h, as Word does on every platform.
   *
   * @returns Shortcuts that fall through to the browser when no panel host exists.
   */
  addKeyboardShortcuts() {
    // Key handling implies a mounted view, so its document owns the focus to restore.
    const open = (mode: "find" | "replace"): boolean => this.editor !== undefined
      && getClassicSearchSession(this.editor).open(this.editor, mode, this.editor.view.dom.ownerDocument);
    return {
      "Mod-f": () => open("find"),
      "Ctrl-h": () => open("replace")
    };
  },

  /** @returns Home Editing group. */
  addRibbonGroups() {
    return [classicGroups.editing];
  },

  /** @returns Find and replace entry. */
  addRibbonItems() {
    return [createClassicEditorRibbonAction("ribbon.search", "home-editing", openSearchAction)];
  },

  /** @returns Renderless provider registering the search panel. */
  addWorkspaceWidgets() {
    return [{
      kind: "workspace-widget",
      id: "workspace.search",
      order: 400,
      mount: mountClassicSearchProvider
    }] satisfies readonly ClassicEditorWorkspaceWidgetContribution[];
  }
});
