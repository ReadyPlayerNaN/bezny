interface HintAnchor {
  badge: HTMLSpanElement;
  point: [number, number];
  x: number;
  y: number;
}

interface HintBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

type PagerEdge = "top" | "bottom";

const overlaps = (a: HintBounds, b: HintBounds) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

export const navigationPagerLabel = (
  page: number,
  count: number,
  compact: boolean
) =>
  compact ? `${page}/${count} PgUp PgDn` : `${page} / ${count} · PgUp / PgDn`;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));

/** Reserve the connector corridor alongside each badge to keep associations clear. */
export const placeNavigationHints = (
  hints: readonly HintAnchor[],
  viewport: { width: number; height: number },
  pager: HTMLSpanElement
) => {
  const sizes = hints.map(({ badge }) => badge.getBoundingClientRect());
  let tallest = 0;
  for (const size of sizes) {
    tallest = Math.max(tallest, size.height);
  }
  const pack = (pagerHeight: number) => {
    const pages: { edge: PagerEdge; bounds: HintBounds[] }[] = [];
    const placements = hints.map(({ point: [xPoint, yPoint], x, y }, index) => {
      const size = sizes[index];
      const width = size?.width ?? 0;
      const height = size?.height ?? 0;
      const edge: PagerEdge =
        pagerHeight > 0 && yPoint < viewport.height / 2 ? "bottom" : "top";
      const minTop = edge === "top" ? pagerHeight : 0;
      const maxTop =
        viewport.height - height - (edge === "bottom" ? pagerHeight : 0);
      const maxLeft = viewport.width - width;
      let left = clamp(x, 0, maxLeft);
      let top = clamp(y, minTop, maxTop);
      if (left !== x || top !== y) {
        // Leave space for the leader endpoint rather than painting over the target.
        const leaderGap = 6;
        const candidates = [
          [xPoint + leaderGap, top],
          [xPoint - width - leaderGap, top],
          [left, yPoint + leaderGap],
          [left, yPoint - height - leaderGap],
        ] as const;
        const [nearest] = candidates
          .filter(
            ([cx, cy]) =>
              cx >= 0 && cx <= maxLeft && cy >= minTop && cy <= maxTop
          )
          .toSorted(
            ([ax, ay], [bx, by]) =>
              Math.hypot(ax - x, ay - y) - Math.hypot(bx - x, by - y)
          );
        if (nearest) {
          [left, top] = nearest;
        }
      }
      const right = left + width;
      const bottom = top + height;
      const end = [
        clamp(xPoint, left, right),
        clamp(yPoint, top, bottom),
      ] as const;
      const leader =
        width > 0 && height > 0 && (end[0] !== xPoint || end[1] !== yPoint)
          ? end
          : undefined;
      const bounds = leader
        ? {
            bottom: Math.max(bottom, yPoint),
            left: Math.min(left, xPoint),
            right: Math.max(right, xPoint),
            top: Math.min(top, yPoint),
          }
        : { bottom, left, right, top };
      const existing = pages.findIndex(
        (candidate) =>
          candidate.edge === edge &&
          !candidate.bounds.some((rect) => overlaps(rect, bounds))
      );
      const page = existing === -1 ? pages.length : existing;
      (pages[page] ??= { bounds: [], edge }).bounds.push(bounds);
      return { leader, left, page, top };
    });
    return { pages, placements };
  };
  if (tallest > viewport.height) {
    return;
  }
  let layout = pack(0);
  let compact = false;
  if (layout.pages.length > 1) {
    pager.hidden = false;
    const measurePager = () => {
      pager.textContent = navigationPagerLabel(
        hints.length,
        hints.length,
        compact
      );
      return pager.getBoundingClientRect().height;
    };
    const pagerBudget = Math.min(
      viewport.height - tallest,
      viewport.height / 2
    );
    let height = measurePager();
    if (height > pagerBudget) {
      compact = true;
      height = measurePager();
    }
    if (height > pagerBudget) {
      // Do not enter a mode whose instructions and codes cannot both be shown.
      return;
    }
    layout = pack(height);
  }
  for (const [index, { badge }] of hints.entries()) {
    const position = layout.placements[index];
    if (position) {
      badge.style.left = `${position.left}px`;
      badge.style.top = `${position.top}px`;
    }
  }
  return { compact, ...layout };
};
