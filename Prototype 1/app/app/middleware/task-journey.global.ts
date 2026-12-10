import { variantFor, variants } from "~/lib/variants";

export default defineNuxtRouteMiddleware((to) => {
  const app = useApp();
  // Task journey: make sure the exercise and its session exist.
  const match = to.path.match(/^\/task\/([^/]+)(?:\/(setup|work|review|reflect|explain))?$/);
  if (match) {
    const [, id, step] = match;
    const task = app.task(id!);
    if (!task) return navigateTo("/", { replace: true });
    // Each variant has exactly one exercise: the other variant's exercise leads to this variant's
    const own = variants[variantFor(to.query)].taskId;
    if (id !== own) return navigateTo({ path: to.path.replace(`/task/${id}`, `/task/${own}`), query: to.query }, { replace: true });
    if (!step) return;
    if (!app.hasContent(id!)) return navigateTo(`/task/${id}`, { replace: true });
    const s = app.ensureSession(id!);
    if (step !== "setup" && !s.started) return navigateTo(`/task/${id}/setup`, { replace: true });
    if ((step === "review" || step === "reflect" || step === "explain") && !s.reviews.length)
      return navigateTo(`/task/${id}/work`, { replace: true });
  }
});
