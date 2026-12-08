import { DEFAULT_VARIANT, variants, type VariantId } from "~/lib/variants";

/** The A/B variant this browser is in (set by `plugins/variant.client.ts` from `?variant=`). */
export function useVariant() {
  const id = useState<VariantId>("variant", () => DEFAULT_VARIANT);
  const config = computed(() => variants[id.value]);
  return { id, config };
}
