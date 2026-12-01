/** Static assets for a browser Tesseract worker. */
export interface TesseractOcrOptions {
  /** URL of Tesseract.js's worker script served from the application origin. */
  readonly workerPath: string;
  /** Directory URL containing the Tesseract.js core scripts. */
  readonly corePath: string;
  /** Directory URL of the compressed .traineddata.gz files. */
  readonly langPath: string;
  /** Engine language codes, such as chi_sim and eng, in recognition priority. */
  readonly languages: readonly string[];
}
