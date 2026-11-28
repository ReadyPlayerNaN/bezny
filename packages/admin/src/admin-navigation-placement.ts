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
const minimumLeaderGap = 6;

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

const inside = (
  point: HintPoint,
  x: number,
  y: number,
  width: number,
  height: number
) => point[0] <= x + width && point[1] <= y + height;

const fitHint = (
  { x, y, points }: HintAnchor,
  { width, height }: { width: number; height: number },
  viewport: { width: number; height: number },
  pagerHeight: number,
  dotExtent: number
) => {
  const preferredEdge =
    (points[0]?.[1] ?? y) < viewport.height / 2 ? "bottom" : "top";
  const edges: PagerEdge[] =
    pagerHeight === 0
      ? ["top"]
      : [preferredEdge, preferredEdge === "top" ? "bottom" : "top"];
  const maxLeft = viewport.width - width;
  const leaderGap = Math.max(minimumLeaderGap, dotExtent);
  for (const edge of edges) {
    const minY = edge === "top" ? pagerHeight : 0;
    const maxY = viewport.height - (edge === "bottom" ? pagerHeight : 0);
    const maxTop = maxY - height;
    const left = clamp(x, 0, maxLeft);
    const top = clamp(y, minY, maxTop);
    for (const point of points) {
      const [px, py] = point;
      if (clamp(py, minY, maxY) !== py) {
        continue;
      }
      if (
        width === 0 ||
        height === 0 ||
        (left === x && top === y && inside(point, x, y, width, height))
      ) {
        return { edge, leader: undefined, left, top };
      }
      const pagerClearance = edge === "top" ? py - minY : maxY - py;
      const viewportClearance = Math.min(
        px,
        py,
        viewport.width - px,
        viewport.height - py
      );
      if (Math.min(pagerClearance, viewportClearance) < dotExtent) {
        continue;
      }
      const candidates = [
        [px + leaderGap, top],
        [px - width - leaderGap, top],
        [left, py + leaderGap],
        [left, py - height - leaderGap],
      ] as const;
      const [nearest] = candidates
        .filter(
          ([cx, cy]) =>
            clamp(cx, 0, maxLeft) === cx && clamp(cy, minY, maxTop) === cy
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
  const [firstHint] = hints;
  const border = firstHint
    ? getComputedStyle(firstHint.badge).borderTopWidth
    : "0";
  const borderWidth = Number(border.replace(/px$/u, "")) || 0;
  const pack = (pagerHeight: number, compactDot = false) => {
    // Match the marker radius and half its outline in the navigation stylesheet.
    const dotExtent = (compactDot ? 2 : 3.5) * borderWidth;
    const pages: { edge: PagerEdge; bounds: HintBounds[] }[] = [];
    const placements = hints.map((hint, index) => {
      const size = sizes[index] ?? { height: 0, width: 0 };
      const position = fitHint(hint, size, viewport, pagerHeight, dotExtent);
      if (!position) {
        return null;
      }
      const { left, top, edge, leader } = position;
      const right = left + size.width;
      const bottom = top + size.height;
      // Reserve a conservative box for the painted leader, not just its centerline.
      const bounds = leader
        ? {
            bottom: Math.max(
              bottom,
              leader.start[1] + dotExtent,
              leader.end[1] + dotExtent
            ),
            left: Math.min(
              left,
              leader.start[0] - dotExtent,
              leader.end[0] - dotExtent
            ),
            right: Math.max(
              right,
              leader.start[0] + dotExtent,
              leader.end[0] + dotExtent
            ),
            top: Math.min(
              top,
              leader.start[1] - dotExtent,
              leader.end[1] - dotExtent
            ),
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
    layout = pack(height, compact);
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
