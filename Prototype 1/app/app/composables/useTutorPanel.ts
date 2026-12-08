/** Shared tutor-rail open state, so the footer button and other screens can open it. */
export function useTutorPanel() {
  const open = useState("tutor-panel-open", () => false);
  return { open };
}
