import type { MindPreviewSource } from "./types";

/**
 * @param element - Mounted image container in the editor's document.
 * @param source - Immutable document, appearance and shared renderer.
 * @param publish - Replaces the adapter's previous image or failure.
 * @returns Release of the observer and any in-flight generation.
 */
export function bindMindPreview(element: HTMLElement,source: MindPreviewSource,publish: (image: string, error?: unknown) => void) {
  const Observer = element.ownerDocument.defaultView?.IntersectionObserver;
  let job: AbortController | undefined, disposed = false, completed = false;
  /** @param visible - Visibility relative to the panel's clipped scroll area. */
  function show(visible: boolean) {
    if (disposed || completed) return;
    if (!visible) { job?.abort(); job = undefined; return; }
    if (job) return;
    const controller = job = new AbortController();
    publish("");
    // Ignore stale work when a card leaves the viewport or changes theme.
    void source.renderer.render(source.document,source.theme,controller.signal,source.priority).then(image => {
      if (controller.signal.aborted) return;
      completed = true;
      observer?.disconnect();
      publish(image);
    }).catch(reason => { if (!controller.signal.aborted) publish("",reason); });
  }
  const observer = Observer && new Observer(([entry]) => show(!!entry?.isIntersecting));
  publish("");
  if (observer) observer.observe(element);
  else show(true);
  return () => { disposed = true; observer?.disconnect(); job?.abort(); };
}
