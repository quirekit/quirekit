/** Size-relative underline geometry shared by every renderer, in the caller's length unit. */
export interface TextUnderlineGeometry {
  /** Normal line width, never below the caller's minimum unit. */ readonly unit: number;
  /** Stroke width; heavy and thick styles double the unit. */ readonly width: number;
  /** Distance from the baseline down to the first line's centre. */ readonly offset: number;
  /** Number of parallel lines. */ readonly lines: 1 | 2;
  /** Centre-to-centre distance between parallel lines. */ readonly gap: number;
  /** Dash pattern, or undefined for a solid or wavy stroke. */ readonly dash?: readonly number[];
  /** Wave shape for wavy styles. */ readonly wave?: TextWaveShape;
}

/** Alternating quadratic wave around a centre line. */
export interface TextWaveShape {
  /** Control-point displacement from the centre line. */ readonly amplitude: number;
  /** Horizontal distance between consecutive on-curve points. */ readonly step: number;
}

/** One quadratic wave segment. */
export interface TextWaveCurve {
  /** Control point. */ readonly control: { readonly x: number; readonly y: number };
  /** End point on the centre line. */ readonly point: { readonly x: number; readonly y: number };
}
