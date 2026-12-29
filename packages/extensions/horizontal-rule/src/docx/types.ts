import type { QuireJSONContent } from "@quirekit/core";
import {
  defineDocxCodecServiceKey,
  type LitAstNode
} from "@quirekit/lit-docx-contract";

/** Document geometry exposed by a host to the horizontal-rule codec. */
export interface HorizontalRuleDocxGeometryService {
  /** Available section body width in twentieths of a point. */
  readonly sectionBodyWidthDxa?: number | undefined;
}

/** Typed host-service key consumed by the horizontal-rule codec. */
export const horizontalRuleDocxGeometryServiceKey =
  defineDocxCodecServiceKey<HorizontalRuleDocxGeometryService>(
    "quirekit.horizontal-rule.geometry"
  );

/** Host-owned attributes of a horizontal rule, such as a pending insertion or deletion of the whole rule. */
export interface HorizontalRuleDocxService {
  /**
   * Reads host-owned attributes of one imported rule.
   *
   * @param node - Source LitAST horizontal rule.
   * @param path - Stable structural source path for carrier identity.
   * @returns Attributes merged into the canonical rule.
   */
  readonly importAttrs: (node: LitAstNode, path: string) => Readonly<Record<string, unknown>>;
  /**
   * Writes host-owned attributes of one exported rule.
   *
   * @param node - Canonical horizontal rule.
   * @param attrs - LitAST paragraph attributes written so far, including preserved source attributes.
   * @returns LitAST paragraph attributes to write.
   */
  readonly exportAttrs: (node: QuireJSONContent, attrs: Readonly<Record<string, unknown>>) => Record<string, unknown>;
}

/** Typed host-service key for host-owned horizontal-rule attributes. */
export const horizontalRuleDocxServiceKey =
  defineDocxCodecServiceKey<HorizontalRuleDocxService>(
    "quirekit.horizontal-rule.host"
  );
