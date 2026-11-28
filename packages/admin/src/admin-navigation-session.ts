import { navigationHintCodes } from "./admin-navigation-hint-codes.js";
import {
  navigationPagerLabel,
  placeNavigationHints,
} from "./admin-navigation-placement.js";
import {
  activateNavigationTarget,
  navigationEditor,
  navigationEventElement,
  navigationScope,
  navigationTargets,
} from "./admin-navigation-targets.js";
import type { NavigationTarget } from "./admin-navigation-targets.js";

import styles from "./admin-navigation.module.scss";

const compositionKeyCode = 229;
const cancellationEvents = [
  "resize",
  "blur",
  "pagehide",
  "popstate",
  "hashchange",
] as const;
const observedAttributes = [
  "disabled",
  "aria-disabled",
  "data-disabled",
  "hidden",
  "inert",
  "aria-hidden",
  "open",
  "data-state",
  "class",
  "style",
  "data-bezny-hint",
  "data-bezny-hints",
  "data-bezny-hint-action",
  "href",
  "role",
  "type",
  "contenteditable",
];

interface NavigationMarker extends NavigationTarget {
  code: string;
  badge: HTMLSpanElement;
}

export const unavailableNavigationKey = (event: KeyboardEvent): boolean =>
  event.defaultPrevented ||
  event.isComposing ||
  event.keyCode === compositionKeyCode ||
  event.ctrlKey ||
  event.altKey ||
  event.metaKey;

const consumeNavigationKey = (event: KeyboardEvent): void => {
  event.preventDefault();
  event.stopImmediatePropagation();
};

const createNavigationOverlay = (
  targets: NavigationTarget[],
  alphabet: string,
  scope: HTMLElement
) => {
  const document = scope.ownerDocument;
  const codes = navigationHintCodes(targets.length, alphabet);
  const overlay = document.createElement("div");
  overlay.className = styles.overlay ?? "";
  overlay.setAttribute("aria-hidden", "true");
  overlay.dataset.beznyHintOverlay = "";
  const hasPopover = typeof overlay.showPopover === "function";
  if (hasPopover) {
    overlay.setAttribute("popover", "manual");
  }
  const fragment = document.createDocumentFragment();
  const markers: NavigationMarker[] = targets.map((target, index) => {
    const badge = document.createElement("span");
    const code = codes[index];
    if (!code) {
      throw new Error("A navigation target is missing its hint code.");
    }
    badge.className = styles.badge ?? "";
    badge.textContent = code.toUpperCase();
    badge.dataset.beznyHintCode = code;
    fragment.append(badge);
    return { ...target, badge, code };
  });
  overlay.append(fragment);
  // Native manual popovers have no focusable content, do not dismiss Radix layers,
  // and render above stacking contexts. Keeping the DOM inside the scope preserves theming.
  scope.append(overlay);
  if (hasPopover) {
    overlay.showPopover();
  }
  const pager = document.createElement("span");
  pager.className = `${styles.badge} ${styles.pager}`;
  pager.dataset.beznyHintPager = "";
  pager.hidden = true;
  overlay.append(pager);
  const layout = placeNavigationHints(
    markers,
    {
      height: document.defaultView?.innerHeight ?? 0,
      width: document.defaultView?.innerWidth ?? 0,
    },
    pager
  );
  if (!layout) {
    overlay.remove();
    return;
  }
  const svgNamespace = "http://www.w3.org/2000/svg";
  const leaders = document.createElementNS(svgNamespace, "svg");
  leaders.setAttribute("class", styles.leaders ?? "");
  leaders.toggleAttribute("data-compact", layout.compact);
  overlay.prepend(leaders);
  const connectors = markers.map(({ code }, index) => {
    const leader = layout.placements[index]?.leader;
    if (!leader) {
      return null;
    }
    const {
      start: [x, y],
      end,
    } = leader;
    const connector = document.createElementNS(svgNamespace, "g");
    connector.dataset.beznyHintLeader = code;
    const line = document.createElementNS(svgNamespace, "line");
    line.setAttribute("x1", String(x));
    line.setAttribute("y1", String(y));
    line.setAttribute("x2", String(end[0]));
    line.setAttribute("y2", String(end[1]));
    const point = document.createElementNS(svgNamespace, "circle");
    point.setAttribute("cx", String(x));
    point.setAttribute("cy", String(y));
    connector.append(line, line.cloneNode(), point);
    leaders.append(connector);
    return connector;
  });
  return { connectors, layout, markers, overlay, pager };
};

export const startNavigationSession = (
  root: HTMLElement,
  alphabet: string,
  letters: string[],
  onEnd: () => void
): (() => void) | undefined => {
  const scope = navigationScope(root);
  const document = root.ownerDocument;
  const view = document.defaultView;
  if (!scope || !view) {
    return;
  }
  // Batch all visibility/geometry reads before rendering any hint DOM.
  const targets = navigationTargets(scope);
  if (targets.length === 0) {
    return;
  }
  const session = createNavigationOverlay(targets, alphabet, scope);
  if (!session) {
    return;
  }
  const { connectors, overlay, markers, pager, layout } = session;
  let prefix = "";
  let page = 0;
  const renderPage = () => {
    for (const [index, marker] of markers.entries()) {
      marker.badge.hidden =
        layout.placements[index]?.page !== page ||
        !marker.code.startsWith(prefix);
      connectors[index]?.toggleAttribute("data-hidden", marker.badge.hidden);
    }
    if (layout.pages.length > 1) {
      pager.dataset.edge = layout.pages[page]?.edge;
      pager.textContent = navigationPagerLabel(
        page + 1,
        layout.pages.length,
        layout.compact
      );
    }
  };
  renderPage();
  let ended = false;
  let removeListeners: (() => void) | null = null;
  const cancel = () => {
    if (ended) {
      return;
    }
    ended = true;
    removeListeners?.();
    overlay.remove();
    onEnd();
  };
  const observer = new MutationObserver((records) => {
    if (records.some((record) => !overlay.contains(record.target))) {
      cancel();
    }
  });
  const onFocus = (event: FocusEvent) => {
    const element = navigationEventElement(event);
    if (element && (navigationEditor(element) || !scope.contains(element))) {
      cancel();
    }
  };
  const updatePrefix = (next: string) => {
    const matches = markers.filter(
      (marker, index) =>
        layout.placements[index]?.page === page && marker.code.startsWith(next)
    );
    if (matches.length === 0) {
      return;
    }
    prefix = next;
    const selected = matches.find((marker) => marker.code === prefix);
    if (selected) {
      cancel();
      activateNavigationTarget(selected);
      return;
    }
    renderPage();
  };
  const onHintKey = (event: KeyboardEvent) => {
    const element = navigationEventElement(event);
    if (
      unavailableNavigationKey(event) ||
      (element && navigationEditor(element))
    ) {
      cancel();
      return;
    }
    if (event.key === "Escape") {
      consumeNavigationKey(event);
      cancel();
      return;
    }
    if (
      layout.pages.length > 1 &&
      (event.key === "PageUp" || event.key === "PageDown")
    ) {
      consumeNavigationKey(event);
      const step = event.key === "PageDown" ? 1 : -1;
      page = Math.max(0, Math.min(layout.pages.length - 1, page + step));
      prefix = "";
      renderPage();
      return;
    }
    const key = event.key.toLowerCase();
    if (event.key !== "Backspace" && !letters.includes(key)) {
      cancel();
      return;
    }
    consumeNavigationKey(event);
    if (!event.repeat) {
      updatePrefix(
        event.key === "Backspace" ? prefix.slice(0, -1) : prefix + key
      );
    }
  };
  removeListeners = () => {
    observer.disconnect();
    view.removeEventListener("keydown", onHintKey, true);
    view.removeEventListener("scroll", cancel, true);
    for (const type of cancellationEvents) {
      view.removeEventListener(type, cancel);
    }
    document.removeEventListener("pointerdown", cancel, true);
    document.removeEventListener("focusin", onFocus);
  };

  // Capture only while hint mode owns the keyboard. Escape must not reach Radix dismissal.
  view.addEventListener("keydown", onHintKey, true);
  view.addEventListener("scroll", cancel, true);
  for (const type of cancellationEvents) {
    view.addEventListener(type, cancel);
  }
  document.addEventListener("pointerdown", cancel, true);
  document.addEventListener("focusin", onFocus);
  observer.observe(document.body, {
    attributeFilter: observedAttributes,
    attributes: true,
    characterData: true,
    childList: true,
    subtree: true,
  });
  return cancel;
};
