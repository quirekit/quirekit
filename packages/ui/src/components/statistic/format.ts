/**
 * Keep integer precision and the locale's grouping boundaries for soft breaks.
 * @param value - Measurement, or missing/non-finite input.
 * @param locale - Language of the active UI provider.
 * @param options - Host-supplied number formatting.
 * @param reserveValue - Optional sample for sizing, including locale-specific separators.
 * @returns The original measurement and its presentation, or undefined for empty data.
 */
export function formatStatistic(value: number | bigint | null | undefined, locale: string, options?: Intl.NumberFormatOptions,
  reserveValue?: number | bigint) {
  if (typeof value !== "bigint" && (typeof value !== "number" || !Number.isFinite(value))) return undefined;
  const formatter = new Intl.NumberFormat(locale, options);
  const parts = formatter.formatToParts(value);
  const reserve = typeof reserveValue === "bigint" || (typeof reserveValue === "number" && Number.isFinite(reserveValue))
    ? formatter.format(reserveValue) : undefined;
  return { value, parts, formattedValue: parts.map(part => part.value).join(""), reserve };
}
