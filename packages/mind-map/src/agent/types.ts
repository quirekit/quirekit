import type { MindMapLayout } from "../model/types";
import type { MindMapFlag, MindMapLabelColorsPatch, MindMapPerson, MindMapPriority, MindMapStar, MindMapSymbol, MindMapTag, MindMapTask } from "../details/types";

/** One topic an Agent creates or changes, addressed by id. */
export interface MindMapDiagramTopicPatch {
  /** Stable topic id; a new id creates the topic. */ readonly id: string;
  /** Literal topic text. */ readonly text?: string;
  /** Parent topic id; required for a new topic, and moves an existing one. */ readonly parent?: string;
  /** Position among the parent's children, counted from 0; new topics default to last. */ readonly index?: number;
  /** Plain note, or null to clear it. */ readonly note?: string | null;
  /** http, https or mailto link, or null to clear it. */ readonly link?: string | null;
  /** Priority marker, or null to clear it. */ readonly marker?: MindMapPriority | null;
  /** Whether the branch is collapsed. */ readonly collapsed?: boolean;
  /** Topic type such as `step` or `case`, or null to clear it. */ readonly kind?: string | null;
  /** Properties to set, merged by key; a null value removes that key. */ readonly props?: Readonly<Record<string, string | null>>;
  /** Identity of the referenced topic in the same map, or null to clear it; it must exist once the edit is applied. */ readonly ref?: string | null;
  /** XMind flag, or null to clear it. */ readonly flag?: MindMapFlag | null;
  /** Complete ordered labels replacing the current ones, or null to clear them. */ readonly labels?: readonly string[] | null;
  /** XMind colour tag, or null to clear it. */ readonly tag?: MindMapTag | null;
  /** XMind task progress, or null to clear it. */ readonly task?: MindMapTask | null;
  /** XMind star, or null to clear it. */ readonly star?: MindMapStar | null;
  /** XMind person, or null to clear it. */ readonly person?: MindMapPerson | null;
  /** XMind symbol, or null to clear it. */ readonly symbol?: MindMapSymbol | null;
}

/** Incremental Agent edit of a mind map. */
export interface MindMapDiagramPatch {
  /** Plain title of the embedding. */ readonly title?: string;
  /** Topics to create or change, applied in order. */ readonly topics?: readonly MindMapDiagramTopicPatch[];
  /** Topic ids to delete with their branches; the main topic cannot be deleted. */ readonly remove?: readonly string[];
  /** Colour per label text across the map, or null to return a label to the default. */ readonly labelColors?: MindMapLabelColorsPatch;
  /** Whole-map layout. */ readonly layout?: MindMapLayout;
}
