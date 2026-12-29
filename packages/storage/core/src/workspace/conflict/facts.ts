import { storageBaseName, storageParentPath } from "../../path.js";
import { formatStorageSize, formatStorageTime } from "../browse/format.js";
import { storageMessages } from "../messages/index.js";
import type { StorageConflictProps } from "./types.js";

/** @param props - Observed file version and language. @returns Information the user will confirm before resolving the conflict. */
export function storageConflictFacts({fileName, current, locale = "en"}: StorageConflictProps) {
  const text = storageMessages(locale);
  return [
    {key:"name", label:text.fileName, value:fileName},
    ...current?.modified === undefined ? [] : [{key:"modified", label:text.remoteModified, value:formatStorageTime(current.modified,locale)}],
    ...current?.size === undefined ? [] : [{key:"size", label:text.remoteSize, value:formatStorageSize(current.size,locale)}]
  ];
}

/**
 * Lead with keeping both edits. Defer version details and destructive choices until requested.
 * @param props - Destination shown by the host and the actual entry from the failed write.
 * @returns The same file identity, optional details and confirmation prompts for both adapters.
 */
export function projectStorageConflict(props: StorageConflictProps) {
  const { fileName, current, locale = "en" } = props;
  const zh = locale.startsWith("zh");
  const text = storageMessages(locale);
  const name = current?.name || storageBaseName(fileName).trimStart();
  const parent = current && storageBaseName(storageParentPath(current.path));
  const location = current && fileName === name ? current.path : fileName;
  const facts = storageConflictFacts({ ...props, fileName: location });
  if (location !== name) facts[0]!.label = text.place;
  else facts.shift();
  return {
    name, parent, facts,
    title: current ? text.conflictTitle : text.missingTitle,
    hint: current ? text.conflictHint : text.missingHint,
    cancel: text.cancel, recreate: text.recreate,
    primary: current ? (zh ? "保留两份" : "Keep both") : text.saveCopy,
    options: zh ? "其他选项" : "More options",
    actions: [
      { choice: "open-latest", label: text.openLatest, warning: "", confirm: zh ? "放弃修改" : "Discard edits",
        question: zh ? "放弃你的修改，打开最新版？" : "Discard your edits and open the latest version?" },
      { choice: "overwrite", label: text.overwrite, confirm: zh ? "确认覆盖" : "Overwrite",
        question: zh ? "覆盖原文件？" : "Overwrite the original?",
        warning: zh ? "原文件里的新修改会丢失。" : "The changes in the original will be lost." },
    ] as const,
  };
}
