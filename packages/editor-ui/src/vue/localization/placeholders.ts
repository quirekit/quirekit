/** `{0}` inserts a value; `{0:page|pages}` inserts it followed by the singular noun when it is 1 and the plural otherwise. */
const placeholder = /\{(\d+)(?::([^|{}]*)\|([^{}]*))?\}/gu;

/**
 * Fills the placeholders of translated copy.
 * @param copy - Translation with `{n}` or `{n:singular|plural}` placeholders.
 * @param read - Value of placeholder `n`, or undefined to leave the placeholder as written.
 * @returns The copy with every known placeholder replaced.
 */
export function fillPlaceholders(copy: string, read: (index: number) => string | undefined): string {
  return copy.replace(placeholder, (token, index: string, singular: string | undefined, plural: string | undefined) => {
    const value = read(Number(index));
    if (value === undefined) return token;
    if (singular === undefined || plural === undefined) return value;
    return `${value} ${Number(value.trim()) === 1 ? singular : plural}`;
  });
}
