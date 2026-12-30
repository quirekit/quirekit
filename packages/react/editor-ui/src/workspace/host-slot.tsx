import { useEffect, useRef } from "react";
import type { EditorHostMount } from "@quirekit/editor-ui/workspace";

/** @param props - Renderer of the host's controls. @returns A header area owned by the embedding page. */
export function EditorUIHostSlot({ mount }: { mount: EditorHostMount }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = container.current!;
    const release = mount(element);
    return () => { release?.(); element.replaceChildren(); };
  }, [mount]);
  return <div ref={container} className="qk-editor-host-slot"/>;
}
