/**
 * Closes brackets a model left open in JSON it wrote as text, such as a list item that ends one brace early.
 * @param text - JSON text.
 * @returns It with every bracket closed where the structure requires.
 */
function closeBrackets(text: string): string {
  const open: string[] = [];
  let result = "", quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (quoted) {
      result += char;
      if (char === "\\") result += text[index += 1] ?? "";
      else if (char === "\"") quoted = false;
      continue;
    }
    if (char === "\"") quoted = true;
    // A list item that ended early: the next brace cannot start inside an object after a comma.
    else if (char === "," && /^\s*\{/u.test(text.slice(index + 1))) while (open.at(-1) === "}" && open.includes("]")) result += open.pop();
    else if (char === "{" || char === "[") open.push(char === "{" ? "}" : "]");
    else if ((char === "}" || char === "]") && open.includes(char)) {
      while (open.at(-1) !== char) result += open.pop();
      open.pop();
    }
    result += char;
  }
  return result + open.reverse().join("");
}

/**
 * Some models write a list or object argument as JSON text, at times with a bracket missing. Those are read as what they
 * spell, so the call need not be sent again; anything else is left for the schema check to explain.
 * @param schema - JSON Schema of the tool's arguments.
 * @param args - Arguments as the model wrote them.
 * @returns Arguments with such texts parsed.
 */
export function readWrittenArguments(schema: unknown, args: unknown): unknown {
  const properties = (schema as { properties?: Record<string, { type?: unknown }> }).properties;
  if (properties === undefined || args === null || typeof args !== "object" || Array.isArray(args)) return args;
  const read = Object.entries(args).flatMap(([name, value]): [string, unknown][] => {
    const type = properties[name]?.type;
    if (typeof value !== "string" || (type !== "array" && type !== "object")) return [];
    for (const text of [value, closeBrackets(value)]) {
      try {
        const parsed: unknown = JSON.parse(text);
        if (parsed !== null && typeof parsed === "object" && Array.isArray(parsed) === (type === "array")) return [[name, parsed]];
      } catch { /* Still not JSON; the schema check says what is expected. */ }
    }
    return [];
  });
  return read.length === 0 ? args : { ...args, ...Object.fromEntries(read) };
}
