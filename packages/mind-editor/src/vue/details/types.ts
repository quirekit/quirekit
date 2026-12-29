import type { MindEditorDrafts } from "../../runtime/drafts/types";
import type { MindMapEditor, MindMapEditorState, MindMapTopicKindOption } from "@quirekit/mind-map-simple";

import type { MindEditorDetailRequest } from "../../ui/details/types";

/** On-demand topic content editor. */
export interface MindEditorDetailsProps {
  /** Owned editor lifetime. */ readonly editor: MindMapEditor;
  /** Workspace-owned pending fields. */ readonly drafts: MindEditorDrafts;
  /** Small draft invalidation counter. */ readonly draftVersion: number;
  /** Accepted source version. */ readonly version: number;
  /** Small selection and permission state. */ readonly state: MindMapEditorState;
  /** Optional field intent from the Insert menu. */ readonly request?: MindEditorDetailRequest | null;
  /** Host-offered kinds. */ readonly topicKinds?: readonly MindMapTopicKindOption[] | undefined;
  /** Whether a kind outside the offered and existing ones may be entered. */ readonly allowCustomKinds?: boolean | undefined;
  /** Labels offered for one-click adding. */ readonly labelSuggestions?: readonly string[] | undefined;
}

