import type { CommandDescriptor, CommandRisk } from "@quirekit/extension-authoring";
import type { Node as PMNode } from "@quirekit/pm";
import type { CommandSpec } from "../types";

/** Where an Agent's call of a described command takes effect. */
export type QuireCommandTarget = "document" | "block" | "text";

/**
 * Side effect of a described command, for the policy deciding whether a call needs approval: `policy`
 * changes how the document is protected or reviewed, which the person approves every time.
 */
export type QuireCommandRisk = CommandRisk;

/** What an Agent's call knows when its parameters are turned into command options. */
export interface QuireCommandAgentContext {
  /** Document the command will run on, with every earlier change of the same edit applied. */
  readonly doc: PMNode;
  /** Position before the target block, or null for a document-level call. */
  readonly pos: number | null;
  /** Selected range of a `text` target (the block content when no text was named), or null. */
  readonly range: { readonly from: number; readonly to: number } | null;
  /** Exact text a `text` call named, or null. */
  readonly text: string | null;
  /** Identity the product gives the Agent, for authored content such as comments; null when none. */
  readonly author: { readonly id: string; readonly name: string } | null;
  /** What `prepare` returned for these parameters; undefined without `prepare`. */
  readonly prepared: unknown;
  /** The document as the Agent read it when the edit began; absent outside an Agent edit. */
  readonly read?: QuireCommandAgentRead | null | undefined;
}

/** The document an Agent read, so numbers it counted there, such as rows of a table, keep their meaning through the edit. */
export interface QuireCommandAgentRead {
  /** The document as read. */
  readonly doc: PMNode;
  /** Position before the target block there, or null for a document-level call. */
  readonly pos: number | null;
  /**
   * @param pos - A position in the document as read.
   * @returns Where it is in the document the command runs on, or null when what held it is gone.
   */
  map(pos: number): number | null;
  /**
   * Says why the call cannot do what the Agent asked, such as a row an earlier call of the same edit deleted; `adapt`
   * then returns null, and the Agent is told this instead of a general failure.
   * @param message - One sentence for the Agent.
   */
  refuse(message: string): void;
}

/** Agent-facing description of one editor command. */
export interface QuireCommandDescriptor extends CommandDescriptor<QuireCommandAgentContext, QuireCommandTarget> {
  /** Node types a block or text target must have; omitted accepts any block. */
  readonly nodes?: readonly string[] | undefined;
}

/** A command with its description, as written in `addCommands()`. */
export type QuireCommandDefinition<Run extends CommandSpec> = QuireCommandDescriptor & {
  /** The Tiptap-shaped command factory. */
  readonly run: Run;
};
