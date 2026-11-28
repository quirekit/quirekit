import type { CollabRootAttribute, CollabServerPlugin } from "@quirekit/collab-contract";

/** Version of the platform declarations below; part of the compatibility list like a feature's rule version. */
export const EDITOR_PLATFORM_RULES_VERSION = "3";

/**
 * Server roles of plugins that come from the editor platform rather than a
 * feature: paste rules, link typing, clearing the document, picture
 * migration, character counts and block identity allocation act on the local
 * peer's input. A trailing paragraph is document state the server keeps.
 * Repeated block identities are caught by the platform rule, not a plugin.
 */
export const EDITOR_PLATFORM_PLUGINS: readonly CollabServerPlugin[] = [
  { kind: "server-plugin", key: "pasteRules", role: "client" },
  { kind: "server-plugin", key: "linkTyping", role: "client" },
  { kind: "server-plugin", key: "clearDocument", role: "client" },
  { kind: "server-plugin", key: "classic-word-graphic-migration", role: "client" },
  { kind: "server-plugin", key: "quireBlockCatalog", role: "client" },
  { kind: "server-plugin", key: "characterCount", role: "client" },
  { kind: "server-plugin", key: "trailingNode", role: "normalize" }
];

/**
 * Strategies of the document attributes the editor platform declares: the
 * document fonts are independent fields, merged field by field.
 */
export const EDITOR_PLATFORM_ROOTS: readonly CollabRootAttribute[] = [
  { kind: "root", attribute: "fontTheme", strategy: "merge" },
  { kind: "root", attribute: "fontTable", strategy: "merge" }
];
