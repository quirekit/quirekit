import type { MindMapDocument, MindMapSnapshot } from "@quirekit/mind-map";
import type { MindMapEditor, MindMapTopicKindOption } from "@quirekit/mind-map-simple";
import type { QuireKitTheme } from "@quirekit/ui";
import type { MindEditorRecoveryOptions } from "../../recovery/types";

/** Host command on the topic context menu, such as copying a link to the topic. */
export interface MindEditorTopicAction {
  /** Stable identity within this editor. */ readonly id: string;
  /** Visible and accessible name. */ readonly label: string;
  /** Icon name resolved by the current QuireIconProvider. */ readonly icon?: string;
  /** @param topicId - Identity of the single selected topic. */ readonly run: (topicId: string) => void;
}

/** Public Vue editor props; source replacement is an explicit host operation. */
export interface MindEditorProps {
  /** Explicit host-owned local draft identity; omitted disables storage and page listeners. */ readonly recovery?: MindEditorRecoveryOptions | undefined;
  /** Initial immutable document; replace its identity to open another document. */ readonly document: MindMapDocument;
  /** Host-controlled document title beside the product name; defaults to the live main-root text. */ readonly title?: string | undefined;
  /** Whether to show the product and title header; embedding hosts that show their own title pass false. Defaults to true. */ readonly header?: boolean | undefined;
  /** Whether authoring commands are unavailable. */ readonly readOnly?: boolean | undefined;
  /** Theme shared by controls, nodes and the viewport. */ readonly theme?: QuireKitTheme | undefined;
  /** Host commands appended to the topic context menu; offered in read-only maps too. */ readonly topicActions?: readonly MindEditorTopicAction[] | undefined;
  /** Kinds offered in the topic content panel; their names replace identifiers on topics. Read when a document opens. */ readonly topicKinds?: readonly MindMapTopicKindOption[] | undefined;
  /** Whether a kind outside `topicKinds` and the map's own kinds may be entered. Defaults to true. */ readonly allowCustomKinds?: boolean | undefined;
  /** Labels offered for one-click adding; any other label can still be typed. */ readonly labelSuggestions?: readonly string[] | undefined;
}

/** Public ref API; no third-party runtime object is exposed. */
export interface MindEditorHandle {
  /** @returns Clear completion after an explicit successful save or cancellation; forced unmount preserves recovery. */ finishRecovery(): Promise<boolean>;
  /** @param document - Exact source accepted by a standalone host. @returns New recovery baseline without resetting editor history. */ acceptRecoverySave(document: MindMapDocument): Promise<void>;
  /** @param document - Version saved by someone else. @returns Whether it is shown in place, keeping viewport and selection; false while input is unfinished, so the host retries later. It replaces edits the host has not saved, so check those first. */ acceptDocument(document: MindMapDocument): Promise<boolean>;
  /** @returns Canonical source after native text is committed. */ getDocument(): Promise<MindMapDocument>;
  /** @returns Content-only SVG without editor chrome or background dots. */ exportSvg(): Promise<MindMapSnapshot>;
  /** Focuses the active editing surface. */ focus(): void;
  /** @returns Completion of fitting content to the current container. */ fit(): Promise<void>;
}

/** Typed Vue events; source serialization stays explicit. */
export interface MindEditorEmits {
  /** Whether a recovery decision blocks authoring and host save. */ recoveryPending: [pending: boolean];
  /** Provides the initialized public controller. */ ready: [editor: MindMapEditor];
  /** Invalidates the current source without copying the full tree. */ change: [count: number];
  /** Reports mount, command or export failures to the host. */ error: [error: unknown];
}
