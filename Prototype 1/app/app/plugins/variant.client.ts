import { parseVariant, VARIANT_STORAGE_KEY } from "~/lib/variants";

/**
 * Picks the A/B variant: `?variant=a|b` (or `?v=`) on any URL wins and is remembered in this browser,
 * otherwise the remembered one, otherwise the default.
 */
export default defineNuxtPlugin(() => {
  const { id } = useVariant();
  const router = useRouter();

  const fromQuery = (q: Record<string, unknown>) => parseVariant(q.variant) ?? parseVariant(q.v);
  const remember = (v: ReturnType<typeof parseVariant>) => {
    if (!v) return;
    id.value = v;
    try {
      localStorage.setItem(VARIANT_STORAGE_KEY, v);
    } catch {
      /* private mode: the choice lasts for this page load */
    }
  };

  let stored: string | null = null;
  try {
    stored = localStorage.getItem(VARIANT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  const params = new URLSearchParams(window.location.search);
  const initial = fromQuery({ variant: params.get("variant"), v: params.get("v") }) ?? parseVariant(stored);
  if (initial) remember(initial);
  router.afterEach((to) => remember(fromQuery(to.query)));
});
