interface HintAnchor {
  badge: HTMLSpanElement;
  x: number;
  y: number;
}

interface HintBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const overlaps = (a: HintBounds, b: HintBounds) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Keep each code at its target; partition overlapping badges into separate pages. */
export const placeNavigationHints = (
  hints: readonly HintAnchor[],
  viewport: { width: number; height: number },
  pager: HTMLSpanElement
) => {
  const sizes = hints.map(({ badge }) => badge.getBoundingClientRect());
  const pack = (reservedTop: number) => {
    const pages: HintBounds[][] = [];
    const placements = hints.map(({ x, y }, index) => {
      const size = sizes[index];
      const width = size?.width ?? 0;
      const height = size?.height ?? 0;
      const left = Math.max(0, Math.min(x, viewport.width - width));
      const top = Math.max(reservedTop, Math.min(y, viewport.height - height));
      const bounds = { bottom: top + height, left, right: left + width, top };
      const existing = pages.findIndex(
        (rects) => !rects.some((rect) => overlaps(rect, bounds))
      );
      const page = existing === -1 ? pages.length : existing;
      (pages[page] ??= []).push(bounds);
      return { left, page, top };
    });
    return { count: pages.length, placements };
  };
  let layout = pack(0);
  if (layout.count > 1) {
    pager.hidden = false;
    pager.textContent = `${hints.length} / ${hints.length} · PgUp / PgDn`;
    const { height } = pager.getBoundingClientRect();
    const tallest = Math.max(...sizes.map((size) => size.height));
    layout = pack(Math.min(height, Math.max(0, viewport.height - tallest)));
  }
  for (const [index, { badge }] of hints.entries()) {
    const position = layout.placements[index];
    if (position) {
      badge.style.left = `${position.left}px`;
      badge.style.top = `${position.top}px`;
    }
  }
  return layout;
};
