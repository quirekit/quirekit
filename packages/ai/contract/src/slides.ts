import type { QuireAiJsonSchema } from "./types";

/** What a described slide command acts on. */
export type QuireAiSlidesCommandTarget = "document" | "slide" | "shape" | "text";

/** Content kind of a shape, as the core lists and targets it. */
export type QuireAiSlidesShapeKind = "text" | "picture" | "table" | "chart" | "group" | "connector" | "media" | "other";

/**
 * Agent-facing facts of a slide editor command, as the core reads them. The editor keeps the
 * adapter that turns Agent values into command options; the core designs targeting and wording.
 */
export interface QuireAiSlidesCommandInfo {
  /** One-line description of what the command does and when to use it. */
  readonly description: string;
  /** JSON Schema of the Agent parameters. */
  readonly params?: QuireAiJsonSchema | undefined;
  /** Target; default `document`. */
  readonly target?: QuireAiSlidesCommandTarget | undefined;
  /** Shape kinds a shape or text target must be. */
  readonly kinds?: readonly QuireAiSlidesShapeKind[] | undefined;
  /** Parameter names counted from 1 by the Agent and from 0 by the command. */
  readonly ordinals?: readonly string[] | undefined;
  /** Side-effect class; `read` commands are not offered for editing. */
  readonly risk?: "read" | "write" | "policy" | "decision" | undefined;
  /** Whether the command must be the only operation of its call. */
  readonly standalone?: boolean | undefined;
  /**
   * Whether the command only records a plan or a choice beside the slides, such as a storyline or design directions,
   * and never changes what they show; a call made only of these applies without review.
   */
  readonly planning?: boolean | undefined;
  /** Catalog group. */
  readonly category?: string | undefined;
  /** Name of the change for people, such as 设置填充, shown on review cards; the model never sees it. */
  readonly label?: string | undefined;
  /**
   * Whether a shape target may be a group of shapes, a unit of repeated items or one item, which the command then acts
   * on together, such as one animation for the whole item.
   */
  readonly group?: boolean | undefined;
}

/** What the editor measured about a slide's design: its composition and the facts worth a note. */
export interface QuireAiSlidesSlideDesign {
  /** Role and element kinds of a slide the editor composed, such as `content:title+bigNumber`; absent otherwise. */
  readonly composition?: string | undefined;
  /** Body geometry of repeated text panels, independent of their titles, word count and colours. */
  readonly cardLayout?: "panel-left" | "panel-right" | "grid" | undefined;
  /** Measured facts past the editor's thresholds. */
  readonly facts: readonly QuireAiSlidesDesignFact[];
}

/**
 * A measured design fact: advice the model weighs, unlike layout problems, which are defects. The editor decides the
 * thresholds; the core words them.
 */
export type QuireAiSlidesDesignFact =
  /** Visible words on the slide, CJK characters counted one each, against the limit for its role. */
  | { readonly kind: "dense"; readonly amount: number; readonly limit: number }
  /** Body text set smaller than the minimum, in points. */
  | { readonly kind: "small-text"; readonly shape: number; readonly size: number; readonly minimum: number }
  /** A title hardly larger than the body text, sizes in points. */
  | { readonly kind: "weak-hierarchy"; readonly shape: number; readonly size: number; readonly body: number }
  /** Large figures of different units sharing the highest type size. */
  | { readonly kind: "competing-metrics"; readonly shapes: readonly number[] }
  /** Text cards whose contents occupy less than half their height. */
  | { readonly kind: "sparse-cards"; readonly shapes: readonly number[] }
  /** Text whose contrast with what is behind it is below the WCAG ratio it needs. */
  | { readonly kind: "low-contrast"; readonly shape: number; readonly ratio: number; readonly needed: number }
  /** Two left edges that almost line up, off by `offset` EMU. */
  | { readonly kind: "near-alignment"; readonly shapes: readonly [number, number]; readonly offset: number }
  /** Share of the slide text and content cover, against the limit. */
  | { readonly kind: "crowded"; readonly coverage: number; readonly limit: number }
  /** More clicks than the slide should take, against the limit. */
  | { readonly kind: "many-clicks"; readonly clicks: number; readonly limit: number }
  /** The shapes of one item or box come in over several clicks. */
  | { readonly kind: "split-item"; readonly shapes: readonly number[]; readonly clicks: number }
  /** A box comes in before what it holds, showing empty, or after it, so its text floats first. */
  | { readonly kind: "box-apart"; readonly shape: number; readonly early: "box" | "content" }
  /** Furniture repeated on other slides is animated. */
  | { readonly kind: "animated-furniture"; readonly shape: number }
  /** Content comes in against the reading order: `later` is read after `earlier` but comes in on a click before it. */
  | { readonly kind: "build-order"; readonly later: number; readonly earlier: number }
  /** The top or bottom of the body area is left empty while the content crowds the other end: the share that is empty. */
  | { readonly kind: "empty-band"; readonly side: "top" | "bottom"; readonly share: number }
  /** A box whose content fills only part of it: the share of its height the content takes. */
  | { readonly kind: "sparse-box"; readonly shape: number; readonly filled: number }
  /** Repeated items that differ in size or spacing; the shapes of all its items. */
  | { readonly kind: "uneven-items"; readonly shapes: readonly number[] }
  /** A long line that joins nothing, such as an axis left after its items were removed. */
  | { readonly kind: "stray-line"; readonly shape: number }
  /** Text or a fill painted in a colour outside the design language, as `#RRGGBB`. */
  | { readonly kind: "off-palette"; readonly shape: number; readonly color: string }
  /** More distinct text sizes on the slide than a clear hierarchy needs, sizes in points from the largest. */
  | { readonly kind: "type-levels"; readonly sizes: readonly number[]; readonly limit: number }
  /** A content slide's title sits `offset` EMU away from where the deck's other content titles sit. */
  | { readonly kind: "header-drift"; readonly shape: number; readonly offset: number }
  /** Effective title point size differs from the majority on comparable pages. */
  | { readonly kind: "title-size"; readonly shape: number; readonly size: number; readonly expected: number }
  /** Title alignment or data-label choices differ from the majority in this family. */
  | { readonly kind: "title-align" | "chart-labels"; readonly shape: number; readonly actual: string; readonly expected: string }
  /** Space from the title to the first matching body block, in EMU. */
  | { readonly kind: "body-gap"; readonly shape: number; readonly gap: number; readonly expected: number }
  /** A possible drafting remnant, identified without sending the surrounding content twice. */
  | { readonly kind: "draft-text"; readonly shape: number; readonly marker: string }
  /** A measured line break separates a number from its unit. */
  | { readonly kind: "split-unit"; readonly shape: number; readonly value: string }
  /** The specified font appears unavailable for the rendered Chinese text on this device. */
  | { readonly kind: "font-fallback"; readonly shape: number; readonly font: string }
  /** A filled box that holds nothing. */
  | { readonly kind: "empty-box"; readonly shape: number };

/** One animation effect of a slide's show, in the order it plays. */
export interface QuireAiSlidesBuildStep {
  /** Shapes it animates. */
  readonly shapes: readonly number[];
  /** When it starts: on a click, with the effect before it, or after it. */
  readonly start: "click" | "with" | "after";
  /** Entrance, emphasis, exit, motion path, or another effect. */
  readonly kind: "entrance" | "emphasis" | "exit" | "path" | "other";
  /** Effect name, such as `fadeIn`, or null for one outside the gallery. */
  readonly effect: string | null;
}

/**
 * What a slide shows, as the editor read it from its shapes: the header, the content in reading order and the
 * furniture repeated on other slides. Shape ids not named anywhere are listed after the content.
 */
export interface QuireAiSlidesStructure {
  /** Title, subtitle and eyebrow, in reading order. */
  readonly header: readonly number[];
  /** Content in reading order. */
  readonly content: readonly QuireAiSlidesElement[];
  /** Footers, page numbers, page marks and decorations the slide shares with other slides. */
  readonly furniture: readonly number[];
}

/** One piece of a slide's content. */
export type QuireAiSlidesElement =
  /** A shape standing alone; a group shape brings its members. */
  | { readonly kind: "shape"; readonly shape: number }
  /** A filled shape with what is drawn inside it in reading order, such as a card, a callout or a panel holding a list. */
  | { readonly kind: "box"; readonly shape: number; readonly holds: readonly QuireAiSlidesElement[] }
  /**
   * Items with the same structure, such as the columns of a timeline, the cards of a row or the lines of an icon list.
   * `row` items stand side by side, `column` items one under another, `grid` items in rows and columns. Each item
   * lists its shapes in paint order; `links` are the lines or arrows that join the items, such as a timeline's axis.
   */
  | { readonly kind: "items"; readonly layout: "row" | "column" | "grid"; readonly items: readonly (readonly number[])[]; readonly links: readonly number[] };
