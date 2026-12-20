import type {
  QuireAiSlidesBuildStep, QuireAiSlidesCommandInfo, QuireAiSlidesDesignFact, QuireAiSlidesElement, QuireAiSlidesShapeKind, QuireAiSlidesSlideDesign, QuireAiSlidesStructure
} from "@quirekit/ai-contract";
import type { QuireDocumentToolImage } from "../document-tools";

export type { QuireAiSlidesBuildStep, QuireAiSlidesDesignFact, QuireAiSlidesElement, QuireAiSlidesSlideDesign, QuireAiSlidesStructure } from "@quirekit/ai-contract";

/** Native chart data of a chart shape. */
export interface QuireAiSlidesChart {
  /** Chart kind, such as `bar` or `line`. */
  readonly kind: string;
  /** Category labels. */
  readonly categories: readonly string[];
  /** Series with one value per category. */
  readonly series: readonly { readonly name: string; readonly values: readonly (number | null)[] }[];
}

/** One shape as the editor reports it. */
export interface QuireAiSlidesShape {
  /** Shape id inside its slide. */
  readonly id: number;
  /** Shape name. */
  readonly name: string;
  /** Content kind. */
  readonly kind: QuireAiSlidesShapeKind;
  /** Placeholder type such as `title` or `body`, or null. */
  readonly placeholder: string | null;
  /** Text, paragraphs separated by line breaks; empty for shapes without text. */
  readonly text: string;
  /** Frame in EMU, or null when the shape has none. */
  readonly bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | null;
  /** Cell texts row by row, for tables. */
  readonly table?: readonly (readonly string[])[] | undefined;
  /** Chart data, for charts. */
  readonly chart?: QuireAiSlidesChart | undefined;
  /** Id of the group holding it, for a member of a group. */
  readonly parent?: number | undefined;
  /** Drawn form of a shape without text, such as `ellipse`, `roundRect` or `rightArrow`. */
  readonly form?: string | undefined;
  /** Description of the picture a placeholder waits for, which the host generates and places in the background. */
  readonly pending?: string | undefined;
  /** Description of a placeholder's picture that could not be generated, such as a subject the picture service refused. */
  readonly failed?: string | undefined;
}

/** One slide as the editor reports it. */
export interface QuireAiSlidesSlide {
  /** Stable slide identity, such as its part name. */
  readonly key: string;
  /** Layout name, or null. */
  readonly layout: string | null;
  /** Whether the show skips it. */
  readonly hidden: boolean;
  /** Speaker notes. */
  readonly notes: string;
  /** Shapes in paint order. */
  readonly shapes: readonly QuireAiSlidesShape[];
  /** Layout defects as the editor measured the drawn slide; absent when the editor cannot measure. */
  readonly problems?: readonly QuireAiSlidesLayoutProblem[] | undefined;
  /** Design facts the editor measured; absent when it measures none. */
  readonly design?: QuireAiSlidesSlideDesign | undefined;
  /** What the slide shows; absent when the editor does not read structure, and the shapes are listed one by one. */
  readonly structure?: QuireAiSlidesStructure | undefined;
  /** Animation effects of the show in the order they play; absent when the editor does not report them. */
  readonly builds?: readonly QuireAiSlidesBuildStep[] | undefined;
}

/** A layout defect of a slide, measured on the drawn text. */
export interface QuireAiSlidesLayoutProblem {
  /**
   * `overflow`: text runs out of its text box; `overlap`: text covers other text or content; `outside-container`: text
   * leaves the filled box it sits in; `off-slide`: text or content leaves the slide; `crosses-line`: a line runs through
   * drawn text.
   */
  readonly kind: "overflow" | "overlap" | "outside-container" | "off-slide" | "crosses-line";
  /** Shape ids: the text or content first, then the shape it overlaps or leaves. */
  readonly shapes: readonly number[];
  /** How far it runs over, in EMU. */
  readonly amount: number;
  /** Width spanning the text and its frame, in EMU, for horizontal overflow. */
  readonly minWidth?: number;
  /** Height spanning the text and its frame, in EMU, for vertical overflow. */
  readonly minHeight?: number;
}

/** What a deck is for, as recorded in it. */
export interface QuireAiSlidesBrief {
  /** What the deck is for. */
  readonly purpose?: string | undefined;
  /** Who watches or reads it. */
  readonly audience?: string | undefined;
  /** Whether a speaker presents it or people read it on their own. */
  readonly delivery: "spoken" | "read";
  /** Speaking time in minutes. */
  readonly minutes?: number | undefined;
  /** Where it is seen. */
  readonly venue?: "room" | "screen" | "phone" | undefined;
}

/** A deck's design language: the colour roles, type and motif decided for this deck, which every slide is drawn in. */
export interface QuireAiSlidesDesign {
  /** Direction name. */
  readonly name: string;
  /** Style card it follows; absent for a style of its own. */
  readonly style?: QuireAiSlidesStyle | undefined;
  /** Colour roles as `#RRGGBB`, in the order the view lists them. */
  readonly palette: Readonly<Record<string, string>>;
  /** Pairs of roles too faint for running text. */
  readonly contrast: readonly { readonly foreground: string; readonly background: string; readonly ratio: number }[];
  /** What each kind of page sits on, worded, and the text role on it, by page kind. */
  readonly pages?: Readonly<Record<string, { readonly background: string; readonly text: string }>> | undefined;
  /** Heading and body typefaces. */
  readonly fonts: { readonly heading: { readonly chinese: string; readonly latin: string }; readonly body: { readonly chinese: string; readonly latin: string } };
  /** Type sizes in points by step. */
  readonly type: Readonly<Record<string, number>>;
  /** Page margin in centimetres. */
  readonly margin: number;
  /** The page grid objects can be placed on, worded with its measures in centimetres. */
  readonly grid?: string | undefined;
  /** Recurring visual element. */
  readonly motif: string;
  /** How components are drawn, by skin field. */
  readonly skin?: Readonly<Record<string, string>> | undefined;
  /** Use of pictures. */
  readonly imagery: string;
  /** Rhythm across slide kinds. */
  readonly rhythm: string;
}

/** A way a design language departs from the ranges of its style card. */
export type QuireAiSlidesStyleMisfit =
  | { readonly kind: "page"; readonly page: "cover" | "content"; readonly expected: string; readonly actual: string }
  | { readonly kind: "primary"; readonly expected: string; readonly actual: string };

/** The style card a design language follows. */
export interface QuireAiSlidesStyle {
  /** Card key. */
  readonly key: string;
  /** Card name. */
  readonly name: string;
  /** The card's design claim. */
  readonly idea: string;
  /** A second card blended in. */
  readonly blend?: { readonly key: string; readonly name: string } | undefined;
  /** Where the card is read in full: a skill and its file; absent for a style of the deck's own. */
  readonly card?: { readonly skill: string; readonly file: string } | undefined;
  /** A style of the deck's own, distilled from a reference or the user's words, in place of a library card. */
  readonly custom?: { readonly hero: string; readonly elements: readonly string[]; readonly motifs: readonly string[]; readonly taboos: readonly string[]; readonly source?: string | undefined } | undefined;
  /** Where the design departs from the card's ranges. */
  readonly misfits: readonly QuireAiSlidesStyleMisfit[];
}

/** A design direction offered for the deck and not yet chosen. */
export interface QuireAiSlidesDirection {
  /** Direction name. */
  readonly name: string;
  /** Primary colour. */
  readonly primary: string;
  /** Name of the style card it follows. */
  readonly style?: string | undefined;
  /** Recurring visual element. */
  readonly motif: string;
  /** Number of sample slides drawn in it. */
  readonly samples: number;
  /** Layout problems measured on its drawn samples. */
  readonly problems?: readonly QuireAiSlidesSampleProblem[] | undefined;
}

/** A layout problem of a direction's sample, naming objects by their place in the sample's list, counted from 1. */
export interface QuireAiSlidesSampleProblem extends Omit<QuireAiSlidesLayoutProblem, "shapes"> {
  /** Sample, counted from 1. */
  readonly sample: number;
  /** Objects: the text or content first, then the object it overlaps or leaves. */
  readonly objects: readonly number[];
}

/** A deck's storyline: its slides before they are built, which the user edits and confirms in the editor. */
export interface QuireAiSlidesPlan {
  /** `draft` while the user reviews it, `confirmed` once they let the slides be built. */
  readonly status: "draft" | "confirmed";
  /** Slides in order. */
  readonly slides: readonly {
    /** The slide's point as a sentence. */
    readonly point: string;
    /** What shows it. */
    readonly proof: string;
    /** Section it belongs to. */
    readonly section?: string | undefined;
    /** Facts still missing. */
    readonly missing?: readonly string[] | undefined;
  }[];
}

/** The deck as the core lists it. */
export interface QuireAiSlidesSnapshot {
  /** Slide size in EMU. */
  readonly size: { readonly width: number; readonly height: number };
  /** The recorded brief, null when the editor keeps briefs but none is recorded; absent when the editor keeps none. */
  readonly brief?: QuireAiSlidesBrief | null | undefined;
  /** The deck's storyline, null when the editor keeps one but none is recorded; absent when the editor keeps none. */
  readonly plan?: QuireAiSlidesPlan | null | undefined;
  /** The deck's design language, null when the editor keeps one but none is recorded; absent when the editor keeps none. */
  readonly design?: QuireAiSlidesDesign | null | undefined;
  /** Whether the host generates pictures from a description, so image objects may be placed. */
  readonly pictures?: boolean | undefined;
  /** The template the user had the deck follow; absent for decks designed for their content. */
  readonly template?: QuireAiSlidesTemplate | undefined;
  /** Design directions offered and waiting for the user's choice. */
  readonly directions?: readonly QuireAiSlidesDirection[] | undefined;
  /** Slides in deck order. */
  readonly slides: readonly QuireAiSlidesSlide[];
}

/** A place of a template page to fill. */
export interface QuireAiSlidesTemplateSlot {
  /** Name it is filled by. */
  readonly key: string;
  /** Whether it holds text or a picture. */
  readonly picture?: boolean | undefined;
  /** Characters that fit. */
  readonly limit?: number | undefined;
  /** The template's own text, when it stays unless replaced. */
  readonly fixed?: string | undefined;
}

/** A page a template offers. */
export interface QuireAiSlidesTemplatePage {
  /** Key it is added by. */
  readonly key: string;
  /** What it is for, such as `cover` or `content`. */
  readonly kind: string;
  /** Its name in the template. */
  readonly name: string;
  /** Places to fill outside its items. */
  readonly slots: readonly QuireAiSlidesTemplateSlot[];
  /** Repeated items: how few and how many fill it, how they stand, and the places of one. */
  readonly items?: { readonly least: number; readonly count: number; readonly layout: string; readonly slots: readonly QuireAiSlidesTemplateSlot[] } | undefined;
  /** Area for free content, in centimetres. */
  readonly area?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number } | undefined;
}

/** The template a deck must follow. */
export interface QuireAiSlidesTemplate {
  /** Its name. */
  readonly name: string;
  /** Its pages; null while its file is not at hand. */
  readonly pages: readonly QuireAiSlidesTemplatePage[] | null;
  /** Rules its author states. */
  readonly notes?: readonly string[] | undefined;
  /** Keys of the slides that still show the template's example text. */
  readonly samples: readonly string[];
}

/** Target of a described command, resolved from block ids by the core. */
export interface QuireAiSlidesTarget {
  /** Slide key, or null. */
  readonly slide: string | null;
  /** Shape id, or null; for a group of shapes, the first of them. */
  readonly shape: number | null;
  /** Every shape of a group target, a unit or one item, for commands that act on groups. */
  readonly shapes?: readonly number[] | undefined;
  /** Exact text inside the shape, or null. */
  readonly text: string | null;
  /**
   * A slide an earlier step of the same call creates, counted from 0 in the order the steps create them; set when the
   * model named it by the id it will get, and then `slide` is null.
   */
  readonly created?: number | undefined;
}

/** One write step; the editor runs every step of a call in one undoable transaction. */
export type QuireAiSlidesStep =
  | { readonly kind: "replace"; readonly slide: string; readonly shape: number; readonly text: string }
  | { readonly kind: "replace_text"; readonly slide: string; readonly shape: number; readonly find: string; readonly replace: string; readonly occurrence: number }
  | { readonly kind: "replace_all"; readonly slide: string; readonly shape: number; readonly find: string; readonly replace: string }
  | { readonly kind: "delete_shape"; readonly slide: string; readonly shape: number }
  | { readonly kind: "delete_slide"; readonly slide: string }
  | { readonly kind: "move_slide"; readonly slide: string; readonly to: number }
  | { readonly kind: "command"; readonly name: string; readonly params: unknown; readonly target: QuireAiSlidesTarget };

/** Outcome of one step. */
export type QuireAiSlidesStepOutcome =
  | {
      readonly ok: true; readonly changed: boolean;
      /** New slides in insertion order. */
      readonly created?: readonly string[] | undefined;
      /** Slides whose builds were regenerated, resolved against the deck at execution time. */
      readonly animated?: readonly string[] | undefined;
    }
  | { readonly ok: false; readonly reason: string };

/** Attribution of a write the AI makes. */
export interface QuireAiSlidesWriteMeta {
  /** Request the write belongs to. */
  readonly requestId: string | null;
  /** Logical operation of the write. */
  readonly operationId: string;
}

/** Engine-neutral slide document an editor adapter provides to the AI core. */
export interface QuireAiSlidesDocument {
  /** @returns Whether the editor is alive. */
  isOpen(): boolean;
  /** @returns Whether the editor accepts writes. */
  isEditable(): boolean;
  /** @param listener - Called once when the editor is destroyed. @returns Detaches it. */
  onDestroy(listener: () => void): () => void;
  /** @returns Token that changes with every change of the deck. */
  revision(): string;
  /** @returns The deck as it is now. */
  read(): QuireAiSlidesSnapshot;
  /** @returns Current keys in page order for picture requests that need no layout diagnostics. */
  slideKeys?(): readonly string[];
  /**
   * Finishes work a read depends on that runs in later tasks, such as measuring drawn slides for layout problems, so
   * the page stays responsive meanwhile. Optional: without it reads are complete at once.
   * @returns Settles when a read reports everything.
   */
  settle?(): Promise<void>;
  /**
   * @param slides - Changed or requested slide keys. Omit to include every package part.
   * @returns File consistency findings, independent of rendering and the author's assessment.
   */
  packageIssues?(slides?: ReadonlySet<string>): readonly { readonly severity: "warning" | "error"; readonly partName?: string; readonly message: string }[];
  /** @returns Current slide and selected shape ids. */
  selection(): { readonly slide: string | null; readonly shapes: readonly number[] };
  /**
   * Draws a slide as the show draws it, for the model to look at. Optional: without it the model judges slides from the
   * deck view alone.
   * @param slide - Slide key.
   * @param click - Settled main sequence click count. Zero shows the opening, omission the static slide.
   * @returns The picture, base64-encoded.
   */
  picture?(slide: string, click?: number): Promise<QuireDocumentToolImage>;
  /**
   * Draw one consistent batch. Overviews group four slides per image in row-major order.
   * @param slides - Resolved keys in the requested order.
   * @param overview - Draw grids instead of individual slides.
   * @param clicks - Optional settled states of a single slide.
   * @param signal - Cancellation of this read.
   * @returns Pictures in the requested order.
   */
  pictureBatch?(slides: readonly string[], overview: boolean, clicks: readonly number[] | undefined, signal: AbortSignal): Promise<readonly QuireDocumentToolImage[]>;
  /** @returns Described commands offered to the Agent, by name. */
  commands(): ReadonlyMap<string, QuireAiSlidesCommandInfo>;
  /**
   * Runs steps in order as one undoable transaction; a step that fails leaves the others.
   * @param steps - Steps to run.
   * @param meta - Attribution.
   * @returns One outcome per step.
   */
  apply(steps: readonly QuireAiSlidesStep[], meta: QuireAiSlidesWriteMeta): readonly QuireAiSlidesStepOutcome[];
  /** @returns An opaque copy of the deck as it is now, for taking a request back. */
  checkpoint(): unknown;
  /**
   * Takes back the changes made since a checkpoint as one undo step, keeping changes made by
   * others in between where they do not collide.
   * @param checkpoint - Copy taken before the first write of a request.
   * @param written - Copy taken after the last write of the request.
   * @returns Whether the deck was restored.
   */
  revert(checkpoint: unknown, written: unknown): Promise<boolean>;
  /** @param listener - Called after every change; `agent` tells AI writes apart. @returns Detaches it. */
  subscribe(listener: (change: { readonly agent: boolean }) => void): () => void;
}

/** Write policy decision. */
export interface QuireAiSlidesWriteDecision {
  /** Whether the write may happen. */
  readonly allowed: boolean;
  /** Whether the request's writes are reviewed when it ends. */
  readonly review?: boolean | undefined;
  /** Refusal reason for the model. */
  readonly reason?: string | undefined;
}
