export function capitalize(value: string | undefined): string {
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Title-cases a person's name for display. Names are stored lowercased (to keep the
 * users-management prefix search case-insensitive), so this restores presentable casing.
 * Capitalizes each word across spaces, hyphens and apostrophes, and handles the common
 * "Mc"/"Mac" prefixes (mcdonald → McDonald). Original casing (e.g. van/de particles) can't
 * be fully recovered from a lowercased store — this covers the overwhelmingly common cases.
 */
export function titleCaseName(value: string | undefined): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .replace(/[^\s\-']+/g, (word) => {
      if (word.length > 2 && (word.startsWith('mc') || word.startsWith('mac'))) {
        const prefixLen = word.startsWith('mac') ? 3 : 2;
        const prefix = word.charAt(0).toUpperCase() + word.slice(1, prefixLen);
        const rest = word.slice(prefixLen);
        return prefix + (rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : '');
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    });
}

/** Joins and title-cases a first/last name, falling back to the provided email. */
export function displayFullName(
  firstName: string | undefined,
  lastName: string | undefined,
  fallback = '',
): string {
  const full = `${titleCaseName(firstName)} ${titleCaseName(lastName)}`.trim();
  return full || fallback;
}

