/**
 * The user study's flow: welcome screen → the exercise → end screen. The exercise opens only after "Start" on the
 * welcome screen, and once the study has ended only the end screen is shown, so the exported data stays final.
 */
export default defineNuxtRouteMiddleware((to) => {
  const study = useStudy();
  const ended = study.ended.value;
  if (to.path === "/done") return ended ? undefined : navigateTo("/", { replace: true });
  if (ended) return navigateTo("/done", { replace: true });
  if (to.path.startsWith("/task/") && !study.started.value) return navigateTo("/", { replace: true });
});
