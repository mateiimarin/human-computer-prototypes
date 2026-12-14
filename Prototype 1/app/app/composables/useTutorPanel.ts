export type SidebarTab = "tutor" | "timeline" | "notes";

/** Shared sidebar open state and active tab, so the footer button and other screens can open it. */
export function useTutorPanel() {
  const open = useState("tutor-panel-open", () => false);
  const tab = useState<SidebarTab>("tutor-panel-tab", () => "tutor");
  return { open, tab };
}
