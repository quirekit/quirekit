import { createElement as h, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { createMarkdownPreview, markdownPreviewClass } from "@quirekit/incremark-core";
import type { PreviewComponentProps } from "./types";

/** @param props - Confirmed immutable preview data. @returns A client-owned renderer mount; SSR and first hydration share the empty mount. */
export function Preview(props: PreviewComponentProps): ReactNode {
  const parent = useRef<HTMLSpanElement>(null);
  const handle = useRef<ReturnType<typeof createMarkdownPreview> | null>(null);
  useLayoutEffect(() => {
    const dom = parent.current;
    if (!dom) return;
    const preview = handle.current = createMarkdownPreview(dom);
    return () => { handle.current = null; preview.destroy(); };
  }, []);
  useLayoutEffect(() => { handle.current?.update(props.inputs); }, [props.inputs]);
  return h("span", { ref: parent, className: markdownPreviewClass(props.inputs.kind), "data-variant": "soft", "data-qk-not-prose": "" });
}
