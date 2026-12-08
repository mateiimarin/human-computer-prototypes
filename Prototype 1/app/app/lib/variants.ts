/**
 * A/B variants for the Milestone 4 test. Both use the optimized Work-page layout (Milestone 3 notebook) and the
 * AI tutor; they differ only in the features listed here.
 *
 * Choose one with `?variant=a` or `?variant=b` on any URL. The choice is kept in this browser until another
 * `?variant=` is opened.
 */
export const variants = {
  a: { label: "A", whoThoughtIt: true },
  b: { label: "B", whoThoughtIt: false },
} as const;

export type VariantId = keyof typeof variants;
export const DEFAULT_VARIANT: VariantId = "a";
export const VARIANT_STORAGE_KEY = "attempt-first:variant";

export function parseVariant(value: unknown): VariantId | null {
  const v = String(Array.isArray(value) ? value[0] : (value ?? "")).trim().toLowerCase();
  return v === "a" || v === "b" ? v : null;
}
