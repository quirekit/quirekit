const limit = 125_000;
const english = new Intl.Segmenter("en", { granularity: "sentence" });
const chinese = new Intl.Segmenter("zh", { granularity: "sentence" });

/**
 * Keep the opening sentence in both languages together. Leave more complex
 * Markdown and entries with just one sentence in either language intact.
 * @param {string} entry - One complete changeset bullet.
 * @returns {string} Paired lead sentences or the original entry.
 */
function lead(entry) {
  const pair = /^- ([^\n]+)\n\n  ([^\n]+)$/u.exec(entry);
  if (!pair || !/\p{Script=Han}/u.test(pair[2])) return entry;
  const en = english.segment(pair[1]).containing(0).segment.trimEnd();
  const zh = chinese.segment(pair[2]).containing(0).segment.trimEnd();
  if (en === pair[1] || zh === pair[2] || !/[.!?]$/u.test(en) || !/[。！？]$/u.test(zh)) return entry;
  if ([en, zh].some((line) => line.split("`").length % 2 === 0 || /[\[\]]/u.test(line))) return entry;
  return `- ${en}\n\n  ${zh}`;
}

/**
 * Fit GitHub's release body without dropping package groups or entire changes.
 * @param {string[]} blocks - Headings, whole bilingual bullets and spacing, in display order.
 * @param {string} assetUrl - URL of the unabridged notes attached to this release.
 * @returns {string} The body to use with GitHub's notes-file option.
 */
export function githubBody(blocks, assetUrl) {
  const full = blocks.join("\n") + "\n";
  if (full.length <= limit) return full;

  const link = `[Full changelog · 完整更新记录](${assetUrl})`;
  const body = [...blocks];
  let excess = full.length + link.length + 2 - limit;
  // Shorten the entries with the most supporting detail first, preserving
  // original order and keeping as many entries as possible verbatim.
  const choices = blocks.map((entry, index) => {
    const text = lead(entry);
    return { index, text, saved: entry.length - text.length };
  }).filter(({ saved }) => saved > 0).sort((a, b) => b.saved - a.saved);
  for (const { index, text, saved } of choices) {
    body[index] = text;
    excess -= saved;
    if (excess <= 0) break;
  }
  if (excess > 0) throw new Error(`GitHub release still exceeds ${limit} characters by ${excess}. Shorten the changeset summaries.`);
  body.splice(1, 0, "", link);
  return body.join("\n") + "\n";
}
