import type { CommandBatch, CommandHost, CommandPort } from "./types";

const reserved = new Set(["then", "run", "chain", "__proto__", "constructor", "prototype"]);

/** @param host - Scene adapter and installed command names.
 * @returns One resolved command table for all entry points. Chains prepare only when run.
 */
export function createCommandPort(host: CommandHost): CommandPort {
  const edits = new Set(host.edits),
    actions = new Set(host.actions);
  for (const name of actions) if (reserved.has(name)) throw new Error("reserved action: " + name);
  for (const name of edits) if (reserved.has(name) || actions.has(name)) throw new Error("reserved command: " + name);
  let active = false;
  /** @param batch - Collected effects. @param check - Preview validation only. @returns True if accepted. */
  function execute(batch: CommandBatch, check: boolean): boolean {
    if (active || !batch.length || !host.available()) return false;
    active = true;
    try {
      const [name, args] = batch[0]!;
      if (actions.has(name)) return batch.length === 1 && host.action(name, args, check);
      return host.commit(batch, check);
    } finally {
      active = false;
    }
  }
  /** @param check - Dry run. @returns A one-shot atomic chain. */
  function chain(check: boolean) {
    const calls: Array<CommandBatch[number]> = [];
    let consumed = false;
    const result: Record<string, (...args: unknown[]) => unknown> = Object.create(null);
    for (const name of edits)
      result[name] = (...args) => {
        if (consumed) throw new Error("command chain already run");
        calls.push([name, args]);
        return result;
      };
    result.run = () => {
      if (consumed) return false;
      consumed = true;
      return execute(calls, check);
    };
    return Object.freeze(result);
  }
  /** @param check - Validation without committing. @returns Callable operations by name. */
  function build(check: boolean) {
    const table: Record<string, (...args: unknown[]) => boolean> = Object.create(null);
    for (const name of [...edits, ...actions]) table[name] = (...args) => execute([[name, args]], check);
    return Object.freeze(table);
  }
  const commands = build(false);
  const preview = Object.freeze(Object.assign(Object.create(null), build(true), { chain: () => chain(true) }));
  return { commands, can: () => preview, chain: () => chain(false), hasCommand: (name) => Object.hasOwn(commands, name) };
}
