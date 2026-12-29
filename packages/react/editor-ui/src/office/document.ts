import { useLayoutEffect, useState } from "react";
import type { OfficeNewFile, OfficeFileCodec, OfficeFileControls, OfficeFileSource } from "./types";

/**
 * A host source change always wins. Replacing a local file changes source identity once,
 * while renaming, language and theme changes leave the live editing session intact.
 * @param document - Host document identity.
 * @param title - Original filename.
 * @param codec - Native load and create operations, omitted from hosted menus.
 * @returns Active source and file controls.
 */
export function useOfficeDocument<Source, Backing = undefined>(document: Source, title: string, codec: OfficeFileCodec<Source, Backing>) {
  const [local, setLocal] = useState<OfficeFileSource<Source, Backing> & { owner: Source; title: string }>();
  const [rename, setRename] = useState<{ source: Source; original: string; name: string }>();
  useLayoutEffect(() => { setLocal(undefined); setRename(undefined); }, [document, codec.hosted]);
  const file = local?.owner === document && !codec.hosted ? local : undefined;
  const source = file?.document ?? document;
  const original = file?.title ?? title;
  /** @param next Confirmed replacement with its own filename and optional storage target. */
  function adopt(next: OfficeNewFile<Source, Backing>) {
    if (!codec.hosted) setLocal({ ...next, owner: document });
  }
  const files: OfficeFileControls = codec.hosted ? {} : {
    ...codec.accept && { accept: codec.accept },
    async open(file, signal) {
      const decoded = await codec.open(file, signal);
      if (decoded && !signal.aborted) adopt({ ...decoded, title: decoded.title ?? file.name });
    },
    ...codec.create && { async create(en: boolean, signal: AbortSignal) {
      const created = await codec.create!(en);
      if (!signal.aborted) adopt(created);
    } },
    rename(name) {
      const next = name.trim();
      if (next && next !== original) setRename({ source, original, name: next });
      else setRename(undefined);
    }
  };
  return { adopt, document: source, backing: file?.backing, files,
    title: rename && rename.source === source && rename.original === original ? rename.name : original };
}
