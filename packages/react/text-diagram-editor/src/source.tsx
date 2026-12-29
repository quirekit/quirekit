import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { createDiagramSourceEditor, type DiagramSourceEditor, type DiagramSourceValue } from "@quirekit/text-diagram-editor/controls";

/** @param props - Controlled language and source. @param ref - Source-local search and Escape. @returns CodeMirror mount. */
export const DiagramSource = forwardRef<DiagramSourceEditor, {
  value: DiagramSourceValue;
  onChange: (source: string) => void;
  onLimit: (exceeded: boolean) => void;
}>(function DiagramSource(props, ref) {
  const parent = useRef<HTMLDivElement>(null);
  const editor = useRef<DiagramSourceEditor | null>(null);
  const callbacks = useRef(props);
  useLayoutEffect(() => {
    const instance = createDiagramSourceEditor({ parent:parent.current!, value:props.value,
      onChange:source => callbacks.current.onChange(source), onLimit:exceeded => callbacks.current.onLimit(exceeded) });
    editor.current = instance;
    return () => { instance.destroy(); editor.current = null; };
  }, []);
  useImperativeHandle(ref, () => editor.current!, []);
  useLayoutEffect(() => { callbacks.current = props; editor.current?.sync(props.value); });
  return <div ref={parent} className="qk-text-diagram-source" data-qk-diagram-source="" />;
});
