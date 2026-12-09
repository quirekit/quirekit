import type { MindMapDetailField } from "../types";
import type { SimpleInstance, SimpleNode } from "../vendor/types";
import { mindMapRuntimeMessages } from "./locale";

/** Movement in CSS pixels after which a press is a drag, not a click on a mark. */
const CLICK_DISTANCE = 4;

/**
 * Explains the small marks after a topic's text: hovering shows their content, clicking opens it.
 * @param mount - Instance-owned surface; its language selects the labels.
 * @param instance - Renderer owning the marks.
 * @param open - Receives a clicked mark after its topic is selected.
 * @returns Listener cleanup.
 */
export function bindMindMapMarks(mount: HTMLElement, instance: SimpleInstance, open: (field: MindMapDetailField) => void): () => void {
  const abort = new AbortController(), view = mount.ownerDocument.defaultView!;
  /** @param target - Event origin. @returns Mark at the target with the element that carries its tooltip. */
  function find(target: EventTarget | null): { /** Content shown by the mark. */ field: MindMapDetailField; /** Topic. */ node: SimpleNode; /** Mark element. */ element: SVGElement } | undefined {
    if (!(target instanceof Element)) return undefined;
    const group = target.closest(".smm-node"); if (!group) return undefined;
    const node = Object.values(instance.renderer.nodeCache).find(item => item.group?.node === group); if (!node) return undefined;
    // Tags list the kind first, then the labels, then the reference.
    const tags = node._tagData ?? [], kinds = node.getData("_quirekitKind") === undefined ? 0 : 1;
    const labels = (node.getData("_quirekitLabels") as readonly string[] | undefined)?.length ?? 0;
    const marks: [MindMapDetailField, SVGElement | undefined][] = [["link", node._hyperlinkData?.node.node], ["note", node._noteData?.node.node],
      ...tags.map((tag, index): [MindMapDetailField, SVGElement] => [index < kinds ? "kind" : index < kinds + labels ? "labels" : "ref", tag.node.node])];
    const mark = marks.find(([, element]) => element?.contains(target));
    return mark ? { field: mark[0], node, element: mark[1]! } : undefined;
  }
  mount.addEventListener("pointerover", event => {
    const mark = find(event.target); if (!mark) return;
    const text = mindMapRuntimeMessages(mount.lang), value = { link: "hyperlink", note: "note", kind: "_quirekitKind", labels: "", ref: "" }[mark.field];
    const content = value ? String(mark.node.getData(value) ?? "") : mark.element.querySelector("text")?.textContent ?? "";
    let title = mark.element.querySelector(":scope > title");
    if (!title) { title = mount.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "title"); mark.element.prepend(title); }
    title.textContent = `${text.marks[mark.field]}${content}`;
  }, { signal: abort.signal });
  let press: { /** Mark. */ mark: NonNullable<ReturnType<typeof find>>; /** Start. */ x: number; /** Start. */ y: number } | undefined;
  mount.addEventListener("pointerdown", (event) => {
    const mark = event.button === 0 && !event.shiftKey && !event.ctrlKey && !event.metaKey ? find(event.target) : undefined;
    press = mark && { mark, x: event.clientX, y: event.clientY };
  }, { capture: true, signal: abort.signal });
  view.addEventListener("pointerup", (event) => {
    const start = press; press = undefined;
    if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) >= CLICK_DISTANCE) return;
    // The press selects its topic first; a press that chose a relation target leaves another topic selected.
    view.setTimeout(() => {
      const selected = instance.renderer.activeNodeList;
      if (!abort.signal.aborted && selected.length === 1 && selected[0] === start.mark.node) open(start.mark.field);
    });
  }, { capture: true, signal: abort.signal });
  return () => abort.abort();
}
