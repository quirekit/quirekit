import { encodeOFDText } from "../../writer/format";
import { decodeSourceEntities } from "../xml/tokens";

/**
 * Decodes OFD's four-hex-digit character escapes after XML entity decoding.
 * @param text - XML-decoded TextCode content.
 * @returns Unicode content with escapes resolved once; any other backslash is literal.
 */
export function decodeSourceText(text: string): string {
  return text.replace(/\\([\da-f]{4})/giu, (_match, digits: string) =>
    String.fromCharCode(parseInt(digits, 16))
  );
}

/**
 * Encodes character data as readers expect it: spaces stay spaces, since readers show a `\0020` escape literally.
 * @param text - Valid Unicode text.
 * @returns Escaped XML character data.
 */
export function encodeSourceText(text: string): string {
  const characters = Array.from(text);
  const lead = characters.findIndex(character => character !== " ");
  const tail =
    characters.length - 1 - [...characters].reverse().findIndex(character => character !== " ");
  return characters
    .map((character, index) => {
      const point = character.codePointAt(0)!;
      // Edge spaces and line controls travel as character references, which XML parsers never strip or normalize.
      if (point === 0x20) {
        return lead < 0 || index < lead || index > tail ? "&#x20;" : " ";
      }
      if (point === 0x09 || point === 0x0a || point === 0x0d) {
        return `&#x${point.toString(16).toUpperCase()};`;
      }
      // XML has no form for other controls, and a backslash before four hex digits would read back as an escape.
      const escaped =
        point < 0x20 ||
        (character === "\\" &&
          /^[\da-f]{4}$/iu.test(characters.slice(index + 1, index + 5).join("")));

      if (escaped) {
        return `\\${point.toString(16).padStart(4, "0")}`;
      }
      return encodeOFDText(character)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
    })
    .join("");
}

/**
 * Encodes text inside retained CDATA delimiters, splitting embedded terminators safely.
 * @param text - Valid Unicode text.
 * @returns CDATA-safe OFD character data.
 */
export function encodeSourceCdata(text: string): string {
  return decodeSourceEntities(encodeSourceText(text)).replaceAll("]]>", "]]]]><![CDATA[>");
}
