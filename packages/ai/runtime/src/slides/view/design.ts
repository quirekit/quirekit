import { overflowSize } from "./overflow";
import type { QuireAiSlidesBrief, QuireAiSlidesDesign, QuireAiSlidesDesignFact, QuireAiSlidesDirection, QuireAiSlidesPlan, QuireAiSlidesSampleProblem, QuireAiSlidesSlideDesign, QuireAiSlidesSnapshot } from "../types";

/** @param emu - Length in EMU. @returns Centimetres with two decimals at most. */
const cm = (emu: number) => Math.round(emu / 3600) / 100;

/** @param value - Number. @returns It with one decimal at most. */
const short = (value: number) => Math.round(value * 10) / 10;

/**
 * Words one design fact as advice, naming the blocks it concerns.
 * @param fact - Measured fact.
 * @param block - Block id of a shape of the slide.
 * @param item - Names a group of shapes, as its unit or item id when it is one.
 * @returns One line.
 */
export function designNoteLine(fact: QuireAiSlidesDesignFact, block: (shape: number) => string, item: (shapes: readonly number[]) => string = shapes => shapes.map(shape => `[${block(shape)}]`).join(" ")): string {
  switch (fact.kind) {
    case "dense": return `${fact.amount} words on the slide; this deck reads best with ${fact.limit} or fewer per slide. Move detail to the notes or split the slide`;
    case "small-text": return `[${block(fact.shape)}] text at ${short(fact.size)}pt is below ${short(fact.minimum)}pt, too small to read from the back`;
    case "weak-hierarchy": return `[${block(fact.shape)}] the title at ${short(fact.size)}pt is hardly larger than the body text at ${short(fact.body)}pt; make it clearly the largest`;
    case "low-contrast": return fact.ratio < 2
      // Text this faint cannot be read at all, so it is worded as the defect it is.
      ? `[${block(fact.shape)}] text is nearly invisible against what is behind it (contrast ${short(fact.ratio)}:1); fix its colour or move it`
      : `[${block(fact.shape)}] text contrast ${short(fact.ratio)}:1 is below ${fact.needed}:1 against what is behind it`;
    case "near-alignment": return `[${block(fact.shapes[0])}] and [${block(fact.shapes[1])}] left edges are ${cm(fact.offset)}cm apart: line them up or set them clearly apart`;
    case "crowded": return `text and content cover ${Math.round(fact.coverage * 100)}% of the slide; leave more room, ${Math.round(fact.limit * 100)}% at most`;
    case "competing-metrics": return `${item(fact.shapes)} mixed metrics compete for attention. For a single takeaway give its figure highlight:true in stats or make supporting figures smaller. Keep genuine peers equal`;
    case "sparse-cards": return `${item(fact.shapes)} text fills less than half of these cards. Trim the panels or group the labels directly around their shared idea`;
    case "many-clicks": return `the slide takes ${fact.clicks} clicks; ${fact.limit} at most, so bring several items in together or split the slide`;
    case "split-item": return `${item(fact.shapes)} comes in piece by piece over ${fact.clicks} moments; bring an item in at once`;
    case "box-apart": return fact.early === "box"
      ? `[${block(fact.shape)}] the box shows empty before what it holds; bring them in together`
      : `[${block(fact.shape)}] what the box holds shows before the box; bring them in together`;
    case "animated-furniture": return `[${block(fact.shape)}] is furniture repeated on other slides but animated; leave it on screen`;
    case "build-order": return `[${block(fact.later)}] comes in before [${block(fact.earlier)}], which is read first; follow the reading order`;
    case "empty-band": return `the ${fact.side} ${Math.round(fact.share * 100)}% of the body area is empty while the content crowds the other side; spread the content or make it larger`;
    case "sparse-box": return `[${block(fact.shape)}] its content fills only ${Math.round(fact.filled * 100)}% of the box; fit the box to the content or give it more`;
    case "uneven-items": return `${item(fact.shapes)} items differ in size or spacing; make them the same`;
    case "stray-line": return `[${block(fact.shape)}] the line joins nothing; remove it or put back what it joined`;
    case "off-palette": return `[${block(fact.shape)}] is painted ${fact.color}, outside the design language; name a colour role so the deck keeps one palette`;
    case "type-levels": return `${fact.sizes.length} text sizes on the slide (${fact.sizes.join(", ")}pt); keep to ${fact.limit} or fewer so the hierarchy reads`;
    case "header-drift": return `[${block(fact.shape)}] the title sits ${cm(fact.offset)}cm away from where the other content slides put theirs; keep content titles in one place`;
    case "title-size": return `[${block(fact.shape)}] title ${fact.size}pt, usually ${fact.expected}pt on comparable pages`;
    case "title-align": return `[${block(fact.shape)}] title alignment ${fact.actual}, usually ${fact.expected}`;
    case "body-gap": return `[${block(fact.shape)}] gap below title ${cm(fact.gap)}cm, usually ${cm(fact.expected)}cm for this layout`;
    case "chart-labels": return `[${block(fact.shape)}] chart labels ${fact.actual}, usually ${fact.expected} on matching charts`;
    case "draft-text": return `[${block(fact.shape)}] possible unfinished text ${JSON.stringify(fact.marker)}. Verify or flag missing facts without guessing`;
    case "split-unit": return `[${block(fact.shape)}] ${JSON.stringify(fact.value)} breaks across lines. Keep the figure and unit together`;
    case "font-fallback": return `[${block(fact.shape)}] possible Chinese font substitution for ${JSON.stringify(fact.font)} on this device. Check line breaks`;
    case "empty-box": return `[${block(fact.shape)}] the box holds nothing; remove it or fill it`;
  }
}

/**
 * Flags repeated side panels from the second page and grids or other compositions from the third. Design is measured
 * lazily, so jumping to a page must not request measurements for the entire deck.
 * @param snapshot - Deck in reading order.
 * @returns Note reader for the slide indices actually being rendered.
 */
export function createRhythmReader(snapshot: QuireAiSlidesSnapshot): (index: number) => string | undefined {
  if (snapshot.template) return () => undefined;
  let last = -1, run = 0, takeaways = 0, cards = 0;
  let layout: QuireAiSlidesSlideDesign["cardLayout"];
  let previous: string | undefined;
  return index => {
    // At a gap, the previous two pages suffice to decide whether this page merits a note.
    if (index !== last + 1) {
      last = Math.max(-1, index - 3);
      previous = undefined;
      run = takeaways = cards = 0;
      layout = undefined;
    }
    while (last < index) {
      const slide = snapshot.slides[++last]!;
      const design = slide.hidden ? undefined : slide.design;
      const composition = design?.composition;
      const sameLayout = design?.cardLayout === layout;
      cards = !design?.cardLayout ? 0 : sameLayout ? cards + 1 : 1;
      layout = design?.cardLayout;
      run = composition === undefined ? 0 : sameLayout && composition === previous ? run + 1 : 1;
      takeaways = composition?.split("+").includes("takeaway") ? takeaways + 1 : 0;
      previous = composition;
    }
    if (cards >= 2 && layout !== "grid") return `another ${layout === "panel-left" ? "left" : "right"} panel beside cards. If the point changed, show its relationship directly instead of repeating the panel`;
    if (cards >= 3) return "three consecutive card grids. Keep aligned comparisons, otherwise switch to the evidence (chart, process or diagram)";
    if (run >= 3) return `same composition (${previous}) as the ${run - 1} slides before it; vary the composition`;
    if (takeaways >= 3) return `a takeaway on ${takeaways} slides in a row; keep it only where the title does not already say the point`;
    return undefined;
  };
}

/** How each venue reads in a sentence. */
const venues = { room: "projected in a room", screen: "shared on a screen", phone: "read on a phone" } as const;

/**
 * @param brief - Recorded brief, null when none is recorded.
 * @returns The view line naming it, or asking for it.
 */
export function briefLine(brief: QuireAiSlidesBrief | null): string {
  if (brief === null) return "No brief recorded for this deck.";
  const parts = [brief.delivery === "spoken" ? "spoken" : "read on its own", brief.minutes ? `${brief.minutes} minutes` : "", brief.venue ? venues[brief.venue] : ""].filter(Boolean);
  const who = [brief.purpose ? `for ${brief.purpose}` : "", brief.audience ? `audience: ${brief.audience}` : ""].filter(Boolean);
  return `Brief: ${parts.join(", ")}${who.length ? `; ${who.join("; ")}` : ""}.`;
}

/**
 * @param plan - Recorded storyline.
 * @returns The view lines listing it: its status, then one line per slide with its section, point, proof and what is
 *   still missing.
 */
export function planLines(plan: QuireAiSlidesPlan): string[] {
  const status = plan.status === "confirmed" ? "confirmed by the user: build the slides from it" : "draft: the user is reviewing it in the storyline view";
  let section: string | undefined;
  return [`Storyline, ${plan.slides.length} slide(s), ${status}:`, ...plan.slides.flatMap((slide, index) => {
    const head = slide.section !== undefined && slide.section !== section ? [`  ${slide.section}`] : [];
    section = slide.section ?? section;
    const missing = slide.missing?.length ? ` (missing: ${slide.missing.join(", ")})` : "";
    return [...head, `    ${index + 1}. ${slide.point} — ${slide.proof}${missing}`];
  })];
}

/**
 * @param design - The deck's design language.
 * @returns View lines that state it, so every slide is drawn in the same roles, sizes and motif.
 */
export function designLines(design: QuireAiSlidesDesign): string[] {
  const roles = Object.entries(design.palette).map(([role, color]) => `${role} ${color}`).join(", ");
  const faint = design.contrast.map(note => `${note.foreground} on ${note.background} ${note.ratio}:1`).join(", ");
  const face = (font: QuireAiSlidesDesign["fonts"]["heading"]) => font.latin === font.chinese ? font.chinese : `${font.chinese} / ${font.latin}`;
  const sizes = Object.entries(design.type).map(([step, size]) => `${step} ${size}pt`).join(", ");
  return [
    `Design language "${design.name}": draw every slide in it, naming colours by role and each slide's kind of page:`,
    ...(design.style ? styleLines(design.style) : ["  style: its own, not from a style card"]),
    `  colours: ${roles}`,
    ...(faint ? [`  too faint for running text, for shapes and large type only: ${faint}`] : []),
    ...(design.pages ? [`  pages: ${Object.entries(design.pages).map(([kind, page]) => `${kind} on ${page.background} with ${page.text} text`).join("; ")}`] : []),
    `  type: heading ${face(design.fonts.heading)}, body ${face(design.fonts.body)}; ${sizes}; margin ${design.margin}cm`,
    ...(design.grid ? [`  grid: ${design.grid}`] : []),
    `  motif: ${design.motif}`,
    ...(design.skin ? [`  component skin: ${Object.entries(design.skin).map(([key, value]) => `${key} ${value}`).join(", ")}`] : []),
    ...(design.imagery ? [`  imagery: ${design.imagery}`] : []),
    ...(design.rhythm ? [`  rhythm: ${design.rhythm}`] : [])
  ];
}

/** How a card's ranges are worded. */
const ranges: Readonly<Record<string, string>> = {
  light: "light", dark: "dark", saturated: "a strong colour", low: "low in chroma", mid: "of middle chroma", high: "vivid"
};

/**
 * @param style - Style card the design follows.
 * @returns View lines naming the card, where to read it, and where the design departs from it.
 */
function styleLines(style: NonNullable<QuireAiSlidesDesign["style"]>): string[] {
  const blend = style.blend ? `, blended with "${style.blend.name}" (${style.blend.key})` : "";
  const misfits = style.misfits.map(misfit => misfit.kind === "page"
    ? `the ${misfit.page} page is ${ranges[misfit.actual] ?? misfit.actual} where the card asks for ${ranges[misfit.expected] ?? misfit.expected}`
    : `the primary colour is ${ranges[misfit.actual] ?? misfit.actual} where the card asks for ${ranges[misfit.expected] ?? misfit.expected}`);
  const custom = style.custom;
  if (custom) return [
    `  style card: the deck's own "${style.name}"${custom.source ? ` (from ${custom.source})` : ""}: ${style.idea} Follow it as you would a library card.`,
    `    hero visual: ${custom.hero}`,
    `    elements: ${custom.elements.join(", ")}${custom.motifs.length ? `; element-library motifs: ${custom.motifs.join(", ")}` : ""}`,
    ...(custom.taboos.length ? [`    avoid: ${custom.taboos.join("; ")}`] : [])
  ];
  return [
    `  style card: "${style.name}" (${style.key})${blend}: ${style.idea}${style.card ? ` Read the card with skill_read (id ${style.card.skill}, file ${style.card.file}) before drawing and follow its hero visual, elements and component skins.` : ""}`,
    ...(misfits.length ? [`  off the style card: ${misfits.join("; ")}. Change the design language, or keep it only if the user asked for it.`] : [])
  ];
}

/**
 * @param directions - Directions offered and not yet chosen.
 * @returns View lines that list them, so the assistant waits for the user's choice instead of building.
 */
export function directionLines(directions: readonly QuireAiSlidesDirection[]): string[] {
  return [
    `Design directions offered, waiting for the user to choose one in the directions view:`,
    ...directions.flatMap((direction, index) => [
      `  ${index + 1}. "${direction.name}"${direction.style ? ` in the style "${direction.style}"` : ""}: primary ${direction.primary}, ${direction.samples} sample slide(s); motif: ${direction.motif}`,
      ...(direction.problems ?? []).map(problem => `    sample ${problem.sample} layout problem: ${sampleProblemLine(problem)}`)
    ]),
    ...(directions.some(direction => direction.problems?.length) ? ["  Fix the samples' layout problems with setDeckDirections before the user chooses; objects are counted from 1 in each sample's list."] : [])
  ];
}

/**
 * @param problem - Layout problem of a sample.
 * @returns It in words, naming objects by their place in the sample's list.
 */
function sampleProblemLine(problem: QuireAiSlidesSampleProblem): string {
  const first = `object ${problem.objects[0]}`;
  const second = problem.objects[1] === undefined || problem.objects[1] === problem.objects[0] ? "another part of the same object" : `object ${problem.objects[1]}`;
  const by = `${Math.round(problem.amount / 36000) / 10}cm`;
  switch (problem.kind) {
    case "overflow": return `${first} text runs ${by} past its text box${overflowSize(problem)}`;
    case "overlap": return `${first} text overlaps ${second} by ${by}`;
    case "outside-container": return `${first} text runs ${by} outside the box behind it, ${second}`;
    case "off-slide": return `${first} runs ${by} off the slide`;
    case "crosses-line": return `${second} line runs ${by} through the text of ${first}`;
  }
}
