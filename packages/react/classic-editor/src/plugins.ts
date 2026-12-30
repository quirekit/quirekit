import { useLayoutEffect, useMemo, useRef } from "react";
import {
  classicSessionTools, collectClassicEditorPluginExtensions, invokeClassicEditorHooks,
  invokeClassicEditorPasteHooks, resolveClassicSessionPlugins, type ClassicSessionContext
} from "@quirekit/classic-editor/shared";
import type { Editor } from "@quirekit/core-react";
import type { ClassicEditorProps } from "./types";

/**
 * @param options - Preset and consumer product declarations.
 * @param content - Same document identity as the underlying editor.
 * @param locale - Current product language.
 * @param backend - Current renderer, replaceable without reinstalling the session.
 * @returns Session plugins, core extensions, toolbar entries, and one binding per mounted editor.
 */
export function useClassicPlugins(options: ClassicEditorProps, content: ClassicEditorProps["content"],
  locale: ClassicSessionContext["locale"], backend: ClassicSessionContext["backend"]) {
  // A render (including an inline plugin array or a view switch) must never swap out
  // the handlers while the old extension instances still own the document.
  const session = useMemo(() => {
    const { plugins, surfaceMode } = resolveClassicSessionPlugins(
      [...options.preset?.plugins ?? [], ...options.plugins ?? []], options.surfaceMode);
    return {
      plugins, tools: classicSessionTools(plugins),
      extensions: collectClassicEditorPluginExtensions(plugins, surfaceMode)
    };
  }, [content]);
  const latest = useRef({ locale, backend });
  const release = useRef<() => void>(undefined);
  useLayoutEffect(() => { latest.current = { locale, backend }; }, [locale, backend]);
  useLayoutEffect(() => () => { release.current?.(); release.current = undefined; }, [session]);

  /**
   * @param editor - Document owner.
   * @param root - Native product root.
   * @param media - Repository shared with document rendering, import and export.
   */
  function mount(editor: Editor, root: HTMLElement | null, media: NonNullable<ClassicEditorProps["media"]>): void {
    const { plugins } = session;
    if (!plugins.length) return;
    const context = (mounted: boolean): ClassicSessionContext => ({
      ...latest.current, instance: { media }, editor: mounted ? editor : undefined, root: mounted ? root ?? undefined : undefined
    });
    const update = () => invokeClassicEditorHooks(plugins, "onUpdate", context(true));
    const paste = (event: Parameters<typeof invokeClassicEditorPasteHooks>[2]) => {
      if (invokeClassicEditorPasteHooks(plugins, context(true), event)) event.event.preventDefault();
    };
    invokeClassicEditorHooks(plugins, "onCreate", context(false));
    editor.on("paste", paste);
    editor.on("update", update);
    release.current = () => {
      editor.off("paste", paste);
      editor.off("update", update);
      invokeClassicEditorHooks(plugins, "onUnmount", context(true));
      invokeClassicEditorHooks(plugins, "onDestroy", context(false));
    };
    invokeClassicEditorHooks(plugins, "onMount", context(true));
  }
  const toolbarPlugins = session.tools.length ? [...session.tools, ...options.toolbarPlugins ?? []] : options.toolbarPlugins;
  return { mount, plugins: session.plugins, extensions: session.extensions, toolbarPlugins };
}
