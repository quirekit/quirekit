/** `m:nary` characters → operator commands; a missing character is the integral. */
export const naryCommands: Readonly<Record<string, string>> = {
  "∫": "int", "∬": "iint", "∭": "iiint", "⨌": "iiiint", "∮": "oint", "∯": "oiint", "∰": "oiiint", "∑": "sum", "∏": "prod",
  "∐": "coprod", "⋃": "bigcup", "⋂": "bigcap", "⋁": "bigvee", "⋀": "bigwedge", "⨁": "bigoplus", "⨂": "bigotimes",
  "⨀": "bigodot", "⨄": "biguplus", "⨆": "bigsqcup", "⨅": "bigsqcap", "⨉": "bigtimes",
  "⨍": "fint", "⨖": "sqint", "∱": "intclockwise", "∲": "varointclockwise", "∳": "ointctrclockwise"
};

/** Operators whose limits sit at the side by default. */
export const sideOperators = new Set([
  "int", "iint", "iiint", "iiiint", "oint", "oiint", "oiiint", "fint", "sqint", "intclockwise", "varointclockwise", "ointctrclockwise"
]);

/** `m:acc` characters → accent commands, including the spacing and combining variants other producers write. */
export const accentCommands: Readonly<Record<string, string>> = {
  "\u0302": "widehat", "^": "widehat", "ˆ": "hat", "˜": "tilde", "\u0303": "widetilde", "~": "widetilde",
  "\u0305": "bar", "\u0304": "bar", "¯": "bar", "‾": "bar", "ˉ": "bar",
  "\u20D7": "vec", "\u20D1": "vec", "→": "vec", "\u20D6": "overleftarrow", "\u20D0": "overleftarrow", "←": "overleftarrow",
  "\u20E1": "overleftrightarrow", "↔": "overleftrightarrow",
  "\u0307": "dot", "˙": "dot", "\u0308": "ddot", "¨": "ddot", "\u20DB": "dddot", "\u20DC": "ddddot",
  "\u030C": "check", "ˇ": "check", "\u0301": "acute", "´": "acute", "\u0300": "grave", "`": "grave", "ˋ": "grave", "ˊ": "acute",
  "\u0306": "breve", "˘": "breve", "\u030A": "mathring", "˚": "mathring",
  "\u20E9": "overbracket", "⎴": "overbracket", "⏞": "overbrace", "⏜": "overparen"
};

/** Upright function names written as commands. */
export const functionNames = new Set(["sin", "cos", "tan", "cot", "sec", "csc", "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh",
  "coth", "sech", "csch", "log", "ln", "lg", "exp", "arg", "deg", "dim", "hom", "ker"]);

/** Limit-like operator names → commands, keyed by the name's LaTeX. */
export const limitOperators: ReadonlyMap<string, string> = new Map([
  ["lim", "lim"], ["lim\\ sup", "limsup"], ["lim\\ inf", "liminf"], ["max", "max"], ["min", "min"], ["sup", "sup"], ["inf", "inf"],
  ["det", "det"], ["gcd", "gcd"], ["Pr", "Pr"]
]);

/** Delimiter characters → `\left`/`\right` spellings; an empty side is `.`. */
export const delimiterSpellings: Readonly<Record<string, string>> = {
  "": ".", "(": "(", ")": ")", "[": "[", "]": "]", "{": "\\{", "}": "\\}", "|": "|", "‖": "\\|", "⟨": "\\langle ", "⟩": "\\rangle ",
  "⌊": "\\lfloor ", "⌋": "\\rfloor ", "⌈": "\\lceil ", "⌉": "\\rceil ", "/": "/", "\\": "\\backslash ",
  "⟦": "\\llbracket ", "⟧": "\\rrbracket ", "⎰": "\\lmoustache ", "⎱": "\\rmoustache ",
  "⌜": "\\ulcorner ", "⌝": "\\urcorner ", "⌞": "\\llcorner ", "⌟": "\\lrcorner "
};

/** Matrix environments wrapped by a delimiter pair, keyed by `begin|end`. */
export const fencedMatrices: Readonly<Record<string, string>> = {
  "(|)": "pmatrix", "[|]": "bmatrix", "{|}": "Bmatrix", "|||": "vmatrix", "‖|‖": "Vmatrix", "{|": "cases"
};

/** Group characters above their base → accent commands. */
export const overGroups: Readonly<Record<string, string>> = {
  "⏞": "overbrace", "⎴": "overbracket", "⏜": "overparen", "→": "overrightarrow", "←": "overleftarrow", "↔": "overleftrightarrow"
};

/** Group characters below their base → accent commands. */
export const underGroups: Readonly<Record<string, string>> = {
  "⏟": "underbrace", "⎵": "underbracket", "⏝": "underparen",
  "→": "underrightarrow", "←": "underleftarrow", "↔": "underleftrightarrow"
};

/** Arrows that stretch to their label → extensible arrow commands. */
export const extensibleArrows: Readonly<Record<string, string>> = {
  "→": "xrightarrow", "←": "xleftarrow", "↔": "xleftrightarrow", "⇒": "xRightarrow", "⇐": "xLeftarrow", "⇔": "xLeftrightarrow",
  "⇌": "xrightleftharpoons", "↦": "xmapsto"
};

/** Group characters whose limit on the same side is an annotation. */
export const annotatedGroups = new Set(["overbrace", "overbracket", "overparen", "underbrace", "underbracket", "underparen"]);
