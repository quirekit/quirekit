/** Coverage a probe canvas reports for one paint. */
interface ProbeInk {
  /** Coverage gain of the browser's bold over regular text. */
  readonly bold: number;
  /** Coverage gain of regular text with the target outline. */
  readonly outlined: number;
  /** Advance gain of the bold face; a designed bold changes advances. Defaults to 1. */
  readonly advance?: number;
}

/**
 * @param gains - Probe coverage gains over regular text.
 * @param seenFonts - Optional sink for the fonts the probe painted.
 * @returns Document whose scratch canvases report fixed coverage.
 */
export function probeDocument(gains: ProbeInk, seenFonts: string[] = []): Document {
  return {
    fonts: { check: () => true },
    createElement: () => {
      let font = "";
      let stroked = false;
      const context = {
        set font(value: string) { font = value; seenFonts.push(value); }, get font() { return font; },
        fillStyle: "", strokeStyle: "", lineWidth: 1,
        fillText: () => undefined,
        strokeText: () => { stroked = true; },
        measureText: () => ({ width: 100 * (/\bbold\b/u.test(font) ? gains.advance ?? 1 : 1) }),
        getImageData: (_x: number, _y: number, width: number, height: number) => {
          const data = new Uint8ClampedArray(width * height * 4);
          const gain = /\bbold\b/u.test(font) ? gains.bold : stroked ? gains.outlined : 1;
          for (let index = 0; index < Math.round(100 * gain); index++) data[index * 4 + 3] = 255;
          return { data };
        }
      };
      return { width: 0, height: 0, getContext: () => context };
    }
  } as unknown as Document;
}
