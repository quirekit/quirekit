import { TaskScope, type ComponentViewHandle } from "@quirekit/msfe-core";
import { createMathRenderer, createMermaidRenderer, createTextDiagramRenderer, type PreviewProps } from "@quirekit/msfe-markdown-extras";
import type { MarkdownPreview } from "./types";

/** @param kind - Confirmed grammar. @returns The shared reading surface and diagram frame classes. */
export function markdownPreviewClass(kind: MarkdownPreview["kind"]): string {
  return ["md-reading-preview", "quire-markdown-preview", kind !== "inlineMath" && "md-reading-preview--block",
    (kind === "mermaid" || kind === "textDiagram") && "qk-code-block qk-prose-source"].filter(Boolean).join(" ");
}

/** @param dom - A mounted, framework-owned container. @returns The read-only formula or diagram lease for this container. */
export function createMarkdownPreview(dom: HTMLElement): ComponentViewHandle<MarkdownPreview> {
  const scope = new TaskScope();
  let handle: ComponentViewHandle<PreviewProps> | undefined;
  let previous: PreviewProps | undefined;
  return {
    /** @param input - Latest committed semantic snapshot. */
    update({ kind, source, text, language }) {
      if (scope.disposed || (previous?.kind === kind && previous.source === source
        && previous.text === text && previous.language === language)) return;
      // Use source-local coordinates only. Reading never owns an editor mutation target.
      const props: PreviewProps = { kind, source, text, ...(language && { language }),
        range: { from: 0, to: source.length }, readOnly: true, target: () => ({ reveal: () => false, release() {} }) };
      if (handle && previous?.kind === kind) {
        handle.update(props);
      } else {
        handle?.destroy();
        const renderer = kind === "mermaid" ? createMermaidRenderer(undefined)
          : kind === "textDiagram" ? createTextDiagramRenderer(undefined) : createMathRenderer(undefined);
        handle = renderer({ dom, props, scope, host: undefined, requestMeasure() {} });
      }
      previous = props;
    },
    /** Reject late async output and release renderer-owned nodes and styles. */
    destroy() {
      if (scope.disposed) return;
      scope.dispose();
      handle?.destroy();
      handle = previous = undefined;
    },
  };
}
