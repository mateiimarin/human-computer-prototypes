/**
 * Lets the session header trigger the work page's "Review" action. The work page registers its handler while it
 * is mounted (client only), so the header button can live in the layout without owning the editor.
 */
const reviewHandler = shallowRef<(() => unknown) | null>(null);

export function useWorkActions() {
  return { reviewHandler };
}
