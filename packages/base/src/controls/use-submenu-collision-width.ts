import type { DropdownMenuSubContentProps } from "@radix-ui/react-dropdown-menu";
import { useCallback } from "react";

/** Expose the whole collision region, not just the space on the chosen side. */
export const useSubmenuCollisionWidth = (
  boundary: DropdownMenuSubContentProps["collisionBoundary"],
  padding: DropdownMenuSubContentProps["collisionPadding"],
  avoidCollisions: DropdownMenuSubContentProps["avoidCollisions"]
) =>
  useCallback(
    (panel: HTMLDivElement | null) => {
      if (!panel || avoidCollisions === false) {
        return;
      }
      const { ownerDocument } = panel;
      const viewport = ownerDocument.defaultView;
      if (!viewport) {
        return;
      }
      const boundaries = (
        Array.isArray(boundary) ? boundary : [boundary]
      ).filter((element) => element !== null && element !== undefined);
      const inset =
        typeof padding === "number"
          ? 2 * padding
          : (padding?.left ?? 0) + (padding?.right ?? 0);
      if (boundaries.length === 0 && inset === 0) {
        return;
      }
      const update = () => {
        const visual = viewport.visualViewport;
        let left = visual?.offsetLeft ?? 0;
        let right =
          left + (visual?.width ?? ownerDocument.documentElement.clientWidth);
        for (const boundaryElement of boundaries) {
          const bounds = boundaryElement.getBoundingClientRect();
          const scale =
            boundaryElement instanceof HTMLElement &&
            boundaryElement.offsetWidth > 0
              ? bounds.width / boundaryElement.offsetWidth
              : 1;
          const start = bounds.left + boundaryElement.clientLeft * scale;
          left = Math.max(left, start);
          right = Math.min(right, start + boundaryElement.clientWidth * scale);
        }
        panel.style.setProperty(
          "--submenu-collision-width",
          `${Math.max(0, right - left - inset)}px`
        );
      };
      update();
      const observer = new ResizeObserver(update);
      for (const element of boundaries) {
        observer.observe(element);
      }
      viewport.addEventListener("resize", update);
      viewport.addEventListener("scroll", update, true);
      viewport.visualViewport?.addEventListener("resize", update);
      viewport.visualViewport?.addEventListener("scroll", update);
      return () => {
        observer.disconnect();
        viewport.removeEventListener("resize", update);
        viewport.removeEventListener("scroll", update, true);
        viewport.visualViewport?.removeEventListener("resize", update);
        viewport.visualViewport?.removeEventListener("scroll", update);
        panel.style.removeProperty("--submenu-collision-width");
      };
    },
    [avoidCollisions, boundary, padding]
  );
