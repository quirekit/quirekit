import type {
  DocxAuthoringApi,
  DocxAuthoringApiOptions
} from "./types.js";
import { createDocxBlocksApi } from "./blocks.js";
import { createDocxCodecApi } from "./codec/index.js";
import { createDocxFallbackApi } from "./fallback.js";
import { createDocxInlineApi } from "./inline.js";
import { createDocxMarksApi } from "./marks.js";
import { createDocxResourcesApi } from "./resources.js";
import { createDocxRoundTripApi } from "./round-trip.js";
import { createDocxStylesApi } from "./styles.js";
import { createDocxTablesApi } from "./tables.js";

/**
 * Creates one immutable semantic DOCX authoring facade.
 *
 * @param options - Optional conversion reporter and codec-level fallback.
 * @returns Complete model-neutral authoring API.
 */
export function createDocxAuthoringApi(
  options: DocxAuthoringApiOptions = {}
): DocxAuthoringApi {
  return Object.freeze({
    ...statelessApis,
    fallback: createDocxFallbackApi(
      options.report,
      options.defaultDiagnostic
    )
  });
}

/** Immutable builders shared by every facade; codecs request a facade per converted node. */
const statelessApis = {
  codec: createDocxCodecApi(),
  blocks: createDocxBlocksApi(),
  tables: createDocxTablesApi(),
  inline: createDocxInlineApi(),
  marks: createDocxMarksApi(),
  styles: createDocxStylesApi(),
  roundTrip: createDocxRoundTripApi(),
  resources: createDocxResourcesApi()
};

/** Standalone immutable authoring facade for non-contextual operations. */
export const docx: DocxAuthoringApi = createDocxAuthoringApi();
