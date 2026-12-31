// Chromium's blink.user_timing trace includes a monotonic timestamp and the
// emitting thread. IDs are local to the port; never include command payloads.
export const markEditorialRestore = (
  id: number,
  phase: "send" | "receive" | "restored" | "reply" | "timeout"
) => {
  if (import.meta.env.VITE_EDITORIAL_RESTORE_TRACE === "1") {
    const name = `editorial.restore.${id}.${phase}`;
    performance.mark(name);
    performance.clearMarks(name);
  }
};
