import { useLayoutEffect, useMemo, useRef } from "react";
import type { ClassicWorkspaceContext, ClassicWorkspaceWidget } from "./types";

/**
 * @param props - One framework-independent controller and the current language.
 * @returns Stable host that survives changes to the ribbon, language and page render backend.
 */
function Widget({ widget, locale }: { widget: ClassicWorkspaceWidget; locale: ClassicWorkspaceContext["locale"] }) {
  const host = useRef<HTMLDivElement>(null);
  const instance = useRef<ReturnType<ClassicWorkspaceWidget["mount"]> | null>(null);
  const language = useRef(locale);
  useLayoutEffect(() => {
    language.current = locale;
    if (host.current) instance.current?.update?.({ ownerDocument: host.current.ownerDocument, locale });
  }, [locale]);
  useLayoutEffect(() => {
    const root = host.current!;
    const mounted = widget.mount({ ownerDocument: root.ownerDocument, locale: language.current });
    instance.current = mounted;
    if (mounted.element !== null) root.append(mounted.element);
    return () => {
      instance.current = null;
      mounted.destroy();
      root.replaceChildren();
    };
  }, [widget]);
  return <div className="qk-classic-editor__workspace-widget" ref={host}/>;
}

/** @param props - Preset contributions. @returns Position-independent workspace layers in plugin order. */
export function WorkspaceWidgets({ widgets, locale }: {
  widgets: readonly ClassicWorkspaceWidget[]; locale: ClassicWorkspaceContext["locale"];
}) {
  const ordered = useMemo(() => [...widgets].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [widgets]);
  return <div className="qk-classic-editor__workspace-widgets">
    {ordered.map(widget => <Widget key={widget.id} widget={widget} locale={locale}/>)}
  </div>;
}
