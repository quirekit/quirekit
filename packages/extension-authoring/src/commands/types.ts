/** Function shape accepted without imposing an engine's command result. */
export type CommandFactory = (...args: never[]) => unknown;

/** Side effect declared for policy evaluation by the consuming AI runtime; `decision` accepts or rejects tracked changes. */
export type CommandRisk = "read" | "write" | "policy" | "decision";

/** Engine-neutral command facts; each engine supplies its own targeting context. */
export interface CommandDescriptor<Context, Target extends string = "document" | "block" | "text"> {
  /** What the command does and when to use it. */
  readonly description: string;
  /** JSON Schema for the single options argument; omitted when there are no options. */
  readonly params?: Readonly<Record<string, unknown>> | undefined;
  /** Target scope; defaults to the document. */
  readonly target?: Target | undefined;
  /** Parameters counted from one by people and from zero by the command. */
  readonly ordinals?: readonly string[] | undefined;
  /** Side-effect class; defaults to write. */
  readonly risk?: CommandRisk | undefined;
  /** Whether the engine's AI runtime must isolate this command from ordinary operations. */
  readonly standalone?: boolean | undefined;
  /** Group used by the command catalog. */
  readonly category?: string | undefined;
  /** Host ports the command needs, such as a renderer; hosts without them do not offer the command. */
  readonly requires?: readonly string[] | undefined;
  /** @param params - Schema-valid arguments. @param context - Current engine target. @returns Options, or null when no target matches. */
  readonly adapt?: ((params: unknown, context: Context) => unknown) | undefined;
  /** @param params - Schema-valid arguments. @param ports - Host resources. @returns Value prepared before synchronous editing. */
  readonly prepare?: ((params: unknown, ports: Readonly<Record<string, unknown>>) => Promise<unknown>) | undefined;
  /** @param params - Schema-valid arguments. @param context - Current engine target. @returns Whether the requested state already holds. */
  readonly satisfied?: ((params: unknown, context: Context) => boolean) | undefined;
}
