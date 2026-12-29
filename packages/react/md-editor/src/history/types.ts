import type { VersionRecord } from "@quirekit/edit-history";
import type { MdEditorLocale, mdVersionView } from "@quirekit/md-editor/controls";
import type { MdVersionListProps } from "../types";

/** One immutable selection in the current version list. */
export interface VersionPreviewProps extends MdVersionListProps {
  /** Selected record. */ record: VersionRecord;
  /** Realm which owns clipboard actions. */ owner: HTMLElement;
  /** Language used by both the list and its preview editor. */ locale: MdEditorLocale;
  /** Translated version labels. */ view: ReturnType<typeof mdVersionView>;
  /** Return to the list without changing the source. */ close: () => void;
  /** Refresh snapshots after a successful restore. */ restored: () => void;
}
