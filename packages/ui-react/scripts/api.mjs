import { resolve } from "node:path";
import ts from "typescript";
import { fileURLToPath } from "node:url";

/** @param namesOnly - Keep inherited native keys without formatting the full DOM catalog. @returns Public React component names and the props TypeScript accepts at each JSX call. */
export function readApi(namesOnly = false) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const file = resolve(root, "tsconfig.json");
  const { config } = ts.readConfigFile(file, ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, root);
  const entry = resolve(root, "src/index.ts");
  const program = ts.createProgram([entry], { ...options, skipLibCheck: true });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entry);
  const api = new Map();
  for (const symbol of checker.getExportsOfModule(checker.getSymbolAtLocation(source))) {
    if (!/^Quire[A-Z]/.test(symbol.name)) continue;
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    if (!(target.flags & ts.SymbolFlags.Value)) continue;
    const type = checker.getTypeOfSymbolAtLocation(target, source);
    const signature = type.getCallSignatures()[0];
    if (!signature) throw new Error("Expected a JSX call signature for " + symbol.name);
    const param = signature.getParameters()[0];
    const props = param && checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(param, source));
    const rows = [];
    for (const property of props?.getProperties() ?? []) {
      if (namesOnly) { rows.push(property.name); continue; }
      const declaration = property.declarations?.[0] ?? property.valueDeclaration;
      const external = declaration?.getSourceFile().fileName ?? "";
      // Keep domain props and Ark options. The native DOM event catalog is inherited.
      if (/\/(@types\/react|typescript\/lib)\//.test(external) && !["children", "ref", "disabled", "onClick", "name", "type", "placeholder", "required"].includes(property.name)) continue;
      if (/^(?:key$|__|dangerouslySetInnerHTML$)/.test(property.name)) continue;
      const field = checker.getTypeOfSymbolAtLocation(property, declaration ?? source);
      const display = checker.typeToString(field, declaration, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope);
      rows.push({
        name: property.name, required: !(property.flags & ts.SymbolFlags.Optional),
        type: display.replace(/import\("[^"]+"\)\./g, "").replace(/ \| undefined$/, ""),
        note: ts.displayPartsToString(property.getDocumentationComment(checker)).trim()
      });
    }
    api.set(symbol.name, namesOnly ? rows : rows.sort((a, b) => Number(b.required) - Number(a.required)));
  }
  return api;
}
