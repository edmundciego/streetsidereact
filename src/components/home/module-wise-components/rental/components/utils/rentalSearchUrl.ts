// Placeholder — real logic shipped with the Rental addon.
export const SEARCH_URL_KEYS = [
  "drv",
  "tt",
  "dur",
  "at",
  "rt",
  "pla",
  "plo",
  "pn",
  "dla",
  "dlo",
  "dn",
  "km",
] as const;

export const toSearchQuery = (..._args: unknown[]): Record<string, string> => ({});
export const fromSearchQuery = (..._args: unknown[]) => null;
export const sameSearch = (..._args: unknown[]): boolean => false;
export const rentalSearchHref = (..._args: unknown[]): string => "";
export const rememberSearchPage = (..._args: unknown[]) => {};
export const rememberedSearchPage = (): string | null => null;
export const withoutSearchQuery = (
  query: Record<string, unknown>
): Record<string, unknown> => query;
