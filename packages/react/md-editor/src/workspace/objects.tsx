import { LinkCards } from "./links";
import { MdLookup, type useMdLookup } from "./blocks/lookup";
import { SlashMenu, type useMdSlash } from "./blocks/slash";
import { BlockRail, type createRail } from "./blocks/rail";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  bindMdObjectSurface, editMdImage, mdToolbarBottom,
  type MdBlockInsertionRequest, type MdImageEdit, type MdObjectBinding, type MdObjectSurface, type MdObjectSurfaceOptions,
} from "@quirekit/md-editor/controls";
import type { MsfeTarget } from "@quirekit/msfe-core";
import { QuireImagePreview, QuireToolbar } from "@quirekit/ui-react";

/**
 * @param props - Document, portal and renderer callbacks for the mounted MSFE surface.
 * @returns The same document-local layers as the Vue renderer, with React controls.
 */
export function ObjectSurface(props: Pick<MdObjectSurfaceOptions, "editor" | "host" | "editPreview"> & {
  portal: RefObject<HTMLDivElement | null>;
  locale: ReturnType<MdObjectSurfaceOptions["locale"]>;
  locked: boolean;
  renderSelection: (portal: RefObject<HTMLElement | null>, layer: RefObject<HTMLElement | null>) => ReactNode;
  rail: ReturnType<typeof createRail> | undefined;
  lookup:ReturnType<typeof useMdLookup>; slash:ReturnType<typeof useMdSlash>;
  insert(request: MdBlockInsertionRequest): void;
  toolbar: RefObject<HTMLElement | null> | null;
  imageEdit: MdImageEdit | undefined;
  previewLink:Parameters<typeof LinkCards>[0]["preview"];
  editLink(target:MsfeTarget):void;
  openImage: (target: MsfeTarget) => void;
}) {
  const { editor, host } = props;
  const layer = useRef<HTMLDivElement>(null), portal = props.portal;
  const [surface, publish] = useState<MdObjectSurface | null>(null);
  const latest = useRef(props), binding = useRef<MdObjectBinding | null>(null);
  useLayoutEffect(() => { latest.current = props; });
  useLayoutEffect(() => {
    publish(null);
    const current = bindMdObjectSurface({
      editor, host, layer: () => layer.current ?? undefined, overlay: () => portal.current ?? undefined,
      locale: () => latest.current.locale, publish,
      editPreview: request => latest.current.editPreview?.(request),
      editImage: range => editMdImage(editor, range, latest.current.openImage, latest.current.imageEdit),
    });
    binding.current = current;
    return () => { current.destroy(); binding.current = null; };
  }, [editor, host]);
  useLayoutEffect(() => { binding.current?.refresh(); }, [props.locale, props.locked]);
  return <>
    <div ref={layer} className="md-document-layer" data-md-document-layer="" data-qk-not-prose="">
      {props.rail && <BlockRail rail={props.rail} layer={layer} portal={portal} mentions={props.lookup.contacts} insert={props.insert}/>}
      <SlashMenu owner={props.slash} layer={layer} toolbar={props.toolbar} mentions={!!props.lookup.contacts} insert={props.insert}/>
      {props.lookup.session && props.lookup.source && <MdLookup layer={layer} toolbar={props.toolbar}
        session={props.lookup.session} source={props.lookup.source} dismiss={props.lookup.close}/>}
      {surface?.ring && <div className="md-object-selection" data-md-object-selection="" style={surface.ring} />}
      {surface?.dock && <div className="md-object-dock" style={surface.dock}>
        <div className="md-object-actions" data-md-object-actions="" style={{top: mdToolbarBottom(props.toolbar?.current) + 8}}>
          <QuireToolbar label={surface.label} items={surface.items} variant="plain" preserveFocus onExecute={surface.execute} />
        </div>
      </div>}
    </div>
    {!props.lookup.session && !surface?.ring && !surface?.gallery && props.renderSelection(portal, layer)}
    <div className="md-overlay-host" data-md-editor-overlay="" data-qk-not-prose="">
      {!props.lookup.session && <LinkCards editor={editor} portal={portal} preview={props.previewLink} edit={props.editLink}/>}
      <div ref={portal} className="md-overlay-target" />
    </div>
    {surface?.gallery && <QuireImagePreview index={surface.gallery.index} items={surface.gallery.items} open
      portalTarget={portal.current ?? undefined} finalFocusEl={surface.restoreFocus}
      onIndexChange={surface.setIndex} onOpenChange={surface.closeGallery} />}
  </>;
}
