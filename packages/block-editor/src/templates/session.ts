import type { Editor } from "@quirekit/core";
import type { BlockTemplateState, RichContentRequest } from "../rich-content/types";
import { blockRecipes, selectedBlockRecipe, templateLines } from "./recipes";
import { freshTemplateContent, readBlockTemplates, templateError, writeBlockTemplates } from "./library";

/**
 * @param editor - Owner of the current workspace.
 * @returns Independent template choices. Restricted storage leaves built-ins usable.
 */
export function initialBlockTemplates(editor: Editor): BlockTemplateState {
  let storage: Storage | undefined;
  try { storage = editor.mountedView?.dom.ownerDocument.defaultView?.localStorage; }
  catch { /* The embedding origin can disable local storage. */ }
  return {storage, custom:storage ? readBlockTemplates(storage) : [], selected:"meeting", error:""};
}

/**
 * @param editor - Installed content types.
 * @param state - Unmodified user recipes and active identity.
 * @param t - Current product dictionary.
 * @returns The preview list, selected recipe and schema-checked insertion.
 */
export function blockTemplateGallery(editor: Editor, state: BlockTemplateState, t: (key: string) => string) {
  const builtIn = blockRecipes(t);
  const recipes = [...builtIn,...state.custom];
  const items = recipes.map((recipe,index) => {
    const warning = templateError(editor.state.schema,recipe.content);
    const custom = index >= builtIn.length;
    return {value:recipe.id, label:recipe.name, custom, disabled:!!warning,
      description:warning ? t(warning) : custom ? t("我的模板") : recipe.description,
      lines:warning ? [] : templateLines(recipe.content)};
  });
  const selected = items.findIndex(item => item.value === state.selected);
  const current = selected < 0 || items[selected]?.disabled ? null : recipes[selected];
  return {items, byId:new Map(items.map(item => [item.value,item])), canInsert:!!current, content:() => current ? freshTemplateContent(current.content) : null};
}

/**
 * Commit storage first. A write failure leaves the visible list, selection and
 * unsaved name unchanged, including against a full or revoked local store.
 * @param editor - Document owning the captured range.
 * @param request - Original insertion task.
 * @param state - Local library choices at the time of the request.
 * @param action - User name or stored template identity to remove.
 * @returns The next selection and visible collection, or user-facing failure.
 */
export function updateBlockTemplates(editor: Editor, request: RichContentRequest, state: BlockTemplateState,
  action: {save: string} | {remove: string}): BlockTemplateState {
  if (!state.storage || ("save" in action && !action.save.trim())) return state;
  try {
    const item = "save" in action ? selectedBlockRecipe(editor,request,action.save) : null;
    const remove = "remove" in action ? action.remove : null;
    const custom = item ? [...state.custom,item] : state.custom.filter(recipe => recipe.id !== remove);
    writeBlockTemplates(state.storage,custom);
    return {...state,custom,selected:item?.id ?? (state.selected === remove ? "meeting" : state.selected),error:""};
  } catch (reason) {
    const error = reason instanceof Error && reason.name === "Error" ? reason.message : "本地模板无法保存，请重试";
    return {...state,error};
  }
}

/**
 * @param event - Native input key. IME confirmation belongs to the composition.
 * @param name - Current local template draft.
 * @returns Whether to save the block stored in the active request.
 */
export function blockTemplateSubmit(event: Pick<KeyboardEvent,"key"|"keyCode"|"isComposing"|"preventDefault">,name?: string): boolean {
  if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return false;
  event.preventDefault();
  return !!name?.trim();
}
