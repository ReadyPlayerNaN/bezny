import { useDirection } from "@radix-ui/react-direction";
import { useCallback, useState } from "react";

type Direction = "ltr" | "rtl";

/** Read HTML direction at the anchor, before a Radix root or portal sets its own. */
export const useInheritedDirection = (explicit?: Direction) => {
  const fallback = useDirection();
  const [inherited, setInherited] = useState<Direction>();
  const directionRef = useCallback(
    (element: HTMLElement | null) => {
      if (!element || explicit) {
        return;
      }
      const ancestors: HTMLElement[] = [];
      for (
        let parent = element.parentElement;
        parent;
        parent = parent.parentElement
      ) {
        ancestors.push(parent);
      }
      const update = () => {
        const owner = ancestors.find(
          (parent) =>
            parent.dir === "ltr" ||
            parent.dir === "rtl" ||
            parent.dir === "auto"
        );
        setInherited(owner && (owner.matches(":dir(rtl)") ? "rtl" : "ltr"));
      };
      update();
      const observer = new MutationObserver(update);
      for (const parent of ancestors) {
        observer.observe(parent, { attributeFilter: ["dir"] });
      }
      return () => observer.disconnect();
    },
    [explicit]
  );
  return { direction: explicit ?? inherited ?? fallback, directionRef };
};
