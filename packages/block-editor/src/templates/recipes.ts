import { v4 } from "uuid";
import type { Editor, QuireJSONContent } from "@quirekit/core";
import type { RichContentRequest, BlockContentTemplate } from "../rich-content/types";
import { blockContentTemplates } from "./catalog";
import { freshTemplateContent, templateError } from "./library";

/** @param t - Active dictionary. @param content - Only bundled, not user-authored template content. @returns The recipe in the current interface language. */
function localizedRecipe(t: (key: string) => string, content: readonly QuireJSONContent[]): QuireJSONContent[] {
  return content.map(node => ({ ...node, ...(node.text ? { text: t(node.text) } : {}),
    ...(node.attrs?.title ? { attrs: { ...node.attrs, title: t(String(node.attrs.title)) } } : {}),
    ...(node.content ? { content: localizedRecipe(t, node.content) } : {}) }));
}

/** @param t - Active dictionary. @returns Built-in recipes only. Custom template text stays authored. */
export function blockRecipes(t: (key: string) => string): BlockContentTemplate[] {
  return blockContentTemplates.map(item => ({ ...item, name: t(item.name), description: t(item.description), content: localizedRecipe(t,item.content) }));
}
/** @param content - Canonical template. @returns A bounded, text-only miniature. */
export function templateLines(content:readonly QuireJSONContent[]):string[] {
  const result:string[]=[];
  /** @param node - Recursive content. */
  function visit(node:QuireJSONContent):void {if(result.length>=6)return;if(node.type==="text"&&node.text)result.push(node.text);else node.content?.forEach(visit);}
  content.forEach(visit);return result;
}

/** @param editor - Session owning the schema. @param request - Captured source. @param name - Authored name. @returns One validated template with fresh identities. */
export function selectedBlockRecipe(editor: Editor, request: RichContentRequest, name: string): BlockContentTemplate {
    const {doc,range}=request, $pos=doc.resolve(range.from);
    const sliced=range.to>range.from?doc.slice(range.from,range.to).content.toJSON() as QuireJSONContent[]|null:null;
    const content=sliced?.length&&sliced.every(item=>editor.state.schema.nodes[item.type??""]?.isBlock)?sliced:
      [$pos.depth? $pos.node($pos.depth).toJSON():doc.nodeAt(range.from)?.toJSON()].filter(Boolean) as QuireJSONContent[];
    const fresh=freshTemplateContent(content), reason=templateError(editor.state.schema,fresh);
    if(reason)throw new Error(reason);
    return {id:v4(),name:name.trim(),description:"我的模板",content:fresh};
}
