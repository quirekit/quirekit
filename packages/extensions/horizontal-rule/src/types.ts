export type {
  HorizontalRuleAlignment,
  HorizontalRulePreset,
  HorizontalRuleStyle,
  HorizontalRuleStyleInput,
  HorizontalRuleVariant
} from "@quirekit/extension-authoring";
import type { HorizontalRuleStyle } from "@quirekit/extension-authoring";

/** Options for the horizontal rule node extension. */
export interface HorizontalRuleOptions {
  /** HTML attributes added when the horizontal rule serializes to HTML. */
  readonly HTMLAttributes: Record<string, unknown>;
  /** Default block node type inserted after a trailing horizontal rule. */
  readonly nextNodeType: string;
  /** Canonical style used when imported or inserted content omits attributes. */
  readonly defaultStyle: HorizontalRuleStyle;
}
