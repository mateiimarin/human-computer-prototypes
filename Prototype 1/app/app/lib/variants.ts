/**
 * A/B variants for the Milestone 4 test. Both use the optimized Work-page layout (Milestone 3 notebook) and the
 * AI tutor; they differ only in the features listed here. Each variant also has its own exercise (`taskId`): the same
 * kind of problem at the same difficulty with a different function, so a student who sees both can't reuse an answer.
 *
 * Choose one with `?variant=a` or `?variant=b` on any URL. The choice is kept in this browser until another
 * `?variant=` is opened.
 */
export const variants = {
  a: { label: "A", whoThoughtIt: true, taskId: "saddle-a" },
  b: { label: "B", whoThoughtIt: false, taskId: "saddle-b" },
} as const;

export type VariantId = keyof typeof variants;
export const DEFAULT_VARIANT: VariantId = "a";
export const VARIANT_STORAGE_KEY = "attempt-first:variant";

export function parseVariant(value: unknown): VariantId | null {
  const v = String(Array.isArray(value) ? value[0] : (value ?? "")).trim().toLowerCase();
  return v === "a" || v === "b" ? v : null;
}

/**
 * The variant for a navigation: `?variant=` (or `?v=`) on it, else the one remembered in this browser, else the
 * default. Route middleware uses this rather than `useVariant()`, which the variant plugin may not have set yet
 * on the first navigation of a page load.
 */
export function variantFor(query: Record<string, unknown>): VariantId {
  const fromQuery = parseVariant(query.variant) ?? parseVariant(query.v);
  if (fromQuery) return fromQuery;
  try {
    return parseVariant(localStorage.getItem(VARIANT_STORAGE_KEY)) ?? DEFAULT_VARIANT;
  } catch {
    return DEFAULT_VARIANT;
  }
}
