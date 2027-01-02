/** Bounded embedded PNG, independent of external asset services. */
export interface MindMapTopicImage {
  /** Self-contained PNG source. */ readonly dataUrl: string;
  /** Display width in unscaled CSS pixels. */ readonly width: number;
  /** Display height in unscaled CSS pixels. */ readonly height: number;
  /** Literal alternative text, retained in fallback exports. */ readonly alt: string;
}

/** Optional content attached to a topic. */
export interface MindMapTopicDetails {
  /** Explicit http, https or mailto address; never navigated automatically. */ readonly link?: string;
  /** Literal plain-text note. */ readonly note?: string;
  /** Priority marker; priorities 4 to 9 are admitted from document version 9. */ readonly marker?: MindMapPriority;
  /** Self-contained image and its display dimensions. */ readonly image?: MindMapTopicImage;
  /** Topic type such as `step` or `case`, admitted from document version 7. */ readonly kind?: string;
  /** Ordered text properties read by tools, admitted from document version 7. */ readonly props?: Readonly<Record<string, string>>;
  /** Identity of a topic in the same map this topic refers to, admitted from document version 7; may dangle. */ readonly ref?: string;
  /** XMind-compatible flag, admitted from document version 8. */ readonly flag?: MindMapFlag;
  /** Ordered, distinct free-text labels shown on the topic, admitted from document version 8. */ readonly labels?: readonly string[];
  /** XMind colour tag, admitted from document version 9. */ readonly tag?: MindMapTag;
  /** XMind task progress, admitted from document version 9. */ readonly task?: MindMapTask;
  /** XMind star, admitted from document version 9. */ readonly star?: MindMapStar;
  /** XMind person, admitted from document version 9. */ readonly person?: MindMapPerson;
  /** XMind symbol, admitted from document version 9. */ readonly symbol?: MindMapSymbol;
}

/** Priority markers, named by their XMind marker identities. */
export type MindMapPriority = `priority-${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`;
/** Colour tags, named by their XMind marker identities. */
export type MindMapTag = `tag-${"red" | "orange" | "yellow" | "green" | "blue" | "dark-purple" | "grey" | "dark-blue"}`;
/** Task progress from not started to done, named by their XMind marker identities. */
export type MindMapTask = `task-${"start" | "oct" | "quarter" | "3oct" | "half" | "5oct" | "3quar" | "7oct" | "done" | "pause"}`;
/** Marker colours shared by stars and people. */
export type MindMapMarkerColor = "red" | "orange" | "yellow" | "green" | "blue" | "purple" | "gray" | "dark-blue" | "dark-green" | "dark-gray";
/** Stars, named by their XMind marker identities. */
export type MindMapStar = `star-${MindMapMarkerColor}`;
/** People, named by their XMind marker identities. */
export type MindMapPerson = `people-${MindMapMarkerColor}`;
/** Symbols of XMind's marker panel, named by their XMind marker identities. */
export type MindMapSymbol = "c_symbol_heart" | "c_symbol_like" | "c_symbol_dislike" | "symbol-pin" | "symbol-idea" | "symbol-lightning"
  | "c_symbol_hourglass" | "c_symbol_telephone" | "c_symbol_pen" | "c_symbol_music" | "symbol-entertainment" | "symbol-100"
  | "c_symbol_flight" | "symbol-run" | "symbol-exclam" | "symbol-question";

/** Marker groups in XMind's marker panel order; a topic holds at most one marker of each group. */
export type MindMapMarkerGroup = "tag" | "priority" | "task" | "flag" | "star" | "person" | "symbol";

/** Topic content field holding each marker group. */
export type MindMapMarkerField = "tag" | "marker" | "task" | "flag" | "star" | "person" | "symbol";

/** One marker group and the identities it admits. */
export interface MindMapMarkerGroupDefinition {
  /** Group identity. */ readonly group: MindMapMarkerGroup;
  /** Topic content field that holds the group's marker. */ readonly field: MindMapMarkerField;
  /** Markers offered for choosing, in panel order. */ readonly offered: readonly string[];
  /** Every admitted marker: the offered ones, then older ones still read from files. */ readonly admitted: readonly string[];
}

/** Flag colours, named by their XMind marker identities. */
export type MindMapFlag = "flag-red" | "flag-orange" | "flag-yellow" | "flag-dark-blue" | "flag-purple"
  | "flag-green" | "flag-blue" | "flag-gray" | "flag-dark-green" | "flag-dark-gray";

/** Preset label colours, stored by name so every host picks its own readable shade. */
export type MindMapLabelColorName = "red" | "orange" | "yellow" | "green" | "blue" | "purple";
/** A preset, or an exact colour as lowercase `#rrggbb`. */
export type MindMapLabelColor = MindMapLabelColorName | `#${string}`;
/** Colour per label text, shared by every topic carrying that label. */
export type MindMapLabelColors = Readonly<Record<string, MindMapLabelColor>>;
/** Label colours to set; null returns a label to the neutral default. */
export type MindMapLabelColorsPatch = Readonly<Record<string, MindMapLabelColor | null>>;

/** Explicit updates; null deletes that field and omission leaves it unchanged. */
export type MindMapDetailsPatch = { readonly [Key in keyof MindMapTopicDetails]?: MindMapTopicDetails[Key] | null };

/** Minimal WHATWG URL result shared by supported Node and browser hosts, with no DOM types. */
export interface MindMapParsedUrl {
  /** Lowercase scheme including colon. */ readonly protocol: string;
  /** Parsed host without credentials or port. */ readonly hostname: string;
  /** Embedded user name. */ readonly username: string;
  /** Embedded password. */ readonly password: string;
  /** Parsed path or mail recipient. */ readonly pathname: string;
}
