import type { MindMapNodeStyle, MindMapStylePatch } from "@quirekit/mind-map";
import type { QuireKitSelectItem } from "@quirekit/ui";

/** One bounded public selector for an admitted formatting field. */
export interface MindStyleSelectField {
  /** Canonical field. */ readonly key: keyof MindMapNodeStyle;
  /** Visible and accessible name. */ readonly label: string;
  /** Default plus admitted explicit values. */ readonly items: readonly QuireKitSelectItem[];
}

/** A one-click look for the selected topics: fill, text and outline together. */
export interface MindQuickStyle {
  /** Stable preset identity. */ readonly value: string;
  /** Visible and accessible name. */ readonly label: string;
  /** Explicit fields applied together; null clears a field back to the theme. */ readonly patch: MindMapStylePatch;
  /** Swatch colors shown in the picker, resolved against the theme for cleared fields. */
  readonly preview: { /** Fill. */ readonly fill: string; /** Text. */ readonly color: string; /** Outline, or none. */ readonly border: string | null };
}

/** One outline choice; undefined clears the explicit shape. */
export interface MindShapeOption {
  /** Canonical shape, or undefined for the theme default. */ readonly shape: NonNullable<MindMapNodeStyle["shape"]> | undefined;
  /** Visible and accessible name. */ readonly label: string;
}

/** Marker values projected for one selected topic, including imported markers. */
export type MindEditorMarkerValues = Readonly<Partial<Record<import("@quirekit/mind-map").MindMapMarkerField,string | null>>>;
