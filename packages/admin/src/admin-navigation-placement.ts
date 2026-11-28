interface HintAnchor {
  badge: HTMLSpanElement;
  points: readonly HintPoint[];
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
type HintPoint = readonly [number, number];
const leaderGap = 6;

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

const fitHint = (
  { x, y, points }: HintAnchor,
  { width, height }: { width: number; height: number },
  viewport: { width: number; height: number },
  pagerHeight: number
) => {
  const preferredEdge =
    (points[0]?.[1] ?? y) < viewport.height / 2 ? "bottom" : "top";
  const edges: PagerEdge[] =
    pagerHeight === 0
      ? ["top"]
      : [preferredEdge, preferredEdge === "top" ? "bottom" : "top"];
  const maxLeft = viewport.width - width;
  for (const edge of edges) {
    const minY = edge === "top" ? pagerHeight : 0;
    const maxY = viewport.height - (edge === "bottom" ? pagerHeight : 0);
    const maxTop = maxY - height;
    const left = clamp(x, 0, maxLeft);
    const top = clamp(y, minY, maxTop);
    for (const [px, py] of points) {
      if (py < minY || py > maxY) {
        continue;
      }
      if (
        width === 0 ||
        height === 0 ||
        (left === x && top === y && px <= left + width && py <= top + height)
      ) {
        return { edge, leader: undefined, left, top };
      }
      const candidates = [
        [px + leaderGap, top],
        [px - width - leaderGap, top],
        [left, py + leaderGap],
        [left, py - height - leaderGap],
      ] as const;
      const [nearest] = candidates
        .filter(
          ([cx, cy]) => cx >= 0 && cx <= maxLeft && cy >= minY && cy <= maxTop
        )
        .toSorted(
          ([ax, ay], [bx, by]) =>
            Math.hypot(ax - x, ay - y) - Math.hypot(bx - x, by - y)
        );
      if (nearest) {
        const [nearLeft, nearTop] = nearest;
        return {
          edge,
          leader: {
            end: [
              clamp(px, nearLeft, nearLeft + width),
              clamp(py, nearTop, nearTop + height),
            ] as HintPoint,
            start: [px, py] as HintPoint,
          },
          left: nearLeft,
          top: nearTop,
        };
      }
    }
  }
};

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
    const placements = hints.map((hint, index) => {
      const size = sizes[index] ?? { height: 0, width: 0 };
      const position = fitHint(hint, size, viewport, pagerHeight);
      if (!position) {
        return null;
      }
      const { left, top, edge, leader } = position;
      const right = left + size.width;
      const bottom = top + size.height;
      const [xPoint, yPoint] = leader?.start ?? [left, top];
      const bounds = {
        bottom: Math.max(bottom, yPoint),
        left: Math.min(left, xPoint),
        right: Math.max(right, xPoint),
        top: Math.min(top, yPoint),
      };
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
  if (
    layout.pages.length > 1 ||
    layout.placements.some((position) => !position)
  ) {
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
  if (layout.placements.some((position) => !position)) {
    // Never show an ambiguous badge if no readable, anchored layout fits.
    return;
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
