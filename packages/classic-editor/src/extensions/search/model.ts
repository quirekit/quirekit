import { Search } from "@quirekit/extension-search";
import type {} from "@quirekit/view/mounted-services";
import { createClassicSearchActivationService } from "./activation";

/** Shared search commands and mounted story navigation, without a panel implementation. */
export const ClassicSearchModel = Search.extend({
  /** @returns View service that lets search enter header, footer, and footnote sessions. */
  addMountedViewServices() {
    return [createClassicSearchActivationService()];
  }
});
