import { expect, it } from "vitest";
import { chordText, keyLabel } from "../../components/kbd/labels";
it("expands symbols without assuming a platform or rewriting custom keys", () => {
  expect(keyLabel(["⌘", "⇧", "K"])).toBe("Command + Shift + K");
  expect(keyLabel(["Ctrl", "S"])).toBe("Ctrl + S");
  expect(keyLabel(["↑"])).toBe("Arrow up");
  expect(keyLabel(["Custom"])).toBe("Custom");
});

it("separates compact chords without splitting a literal plus or other custom key names", () => {
  expect(chordText(["⌘C"])).toBe("⌘ + C");
  expect(chordText(["⇧⌘", "S"])).toBe("⇧ + ⌘ + S");
  expect(chordText(["Ctrl+Shift+S"])).toBe("Ctrl + Shift + S");
  expect(chordText(["Ctrl++"])).toBe("Ctrl + +");
  expect(chordText(["C++"])).toBe("C++");
  expect(keyLabel(["⇧⌘K"])).toBe("Shift + Command + K");
});
