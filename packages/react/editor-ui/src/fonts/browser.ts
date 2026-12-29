import type { EditorFontFamily, EditorFontLibrary } from "./types";

/**
 * @param families - Additional typefaces declared by the host.
 * @param owner - Document providing web fonts.
 * @returns A browser-only catalog with session-local recents. No system permission is requested.
 */
export function createBrowserFontLibrary(families: readonly string[] = [], owner:Document=document): EditorFontLibrary<EditorFontFamily> {
  const names = new Set([...families,"sans-serif","serif","monospace","system-ui",...Array.from(owner.fonts ?? [],font=>font.family)]);
  const events = new EventTarget();
  let recent:string[]=[];
  const catalog = Array.from(names, family=>({family,sourceId:"browser"}));
  return {
    sources:[], families:catalog, importedFamilies:[],
    get recentFamilies(){return recent;},
    subscribe(listener) {
      events.addEventListener("change",listener);
      return () => events.removeEventListener("change",listener);
    },
    rememberRecentFamily(name) {
      recent=[name,...recent.filter(item=>item!==name)].slice(0,24);
      events.dispatchEvent(new Event("change"));
    },
    async previewFamily(font){await owner.fonts?.load("18px "+JSON.stringify(font.family));},
    async search(_source,query){return catalog.filter(font=>font.family.toLowerCase().includes(query.toLowerCase()));},
    async importFamily(){throw new Error("The browser catalog is read-only.");},
    async removeFamily(){throw new Error("The browser catalog is read-only.");}
  };
}
