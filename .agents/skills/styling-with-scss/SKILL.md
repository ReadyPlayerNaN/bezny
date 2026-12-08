---
name: styling-with-scss
description: Enforce Bezny's styling stack when writing any CSS. Use when styling components or screens, adding stylesheets, choosing a styling approach, or before accepting code that brings Tailwind, CSS-in-JS, utility classes, or inline design styles.
metadata:
  author: bezny
---

# Styling with SCSS

Bezny is a React and TypeScript UI framework for admin interfaces. This skill belongs to this project only.

Styling in Bezny is **SCSS modules plus the four-layer token system — nothing else**. The layer workflow itself lives in `using-scss-tokens`; this skill is the hard boundary around it.

## Forbidden (reject in review, do not introduce)

- **Tailwind or any utility-class framework.** No `@tailwind` directives, no utility-class composition in `className` strings, no atomic-class build steps. Utility soup bypasses the token chain, defeats runtime theming, and cannot pass the emitted-token tests.
- **CSS-in-JS of any kind.** No styled-components, emotion, vanilla-extract, panda, linen, or style objects. Component styles are colocated SCSS, compiled by Vite, scoped by CSS modules, and verified by tests that read the built stylesheet.
- **Design values in inline styles.** `style={{ ... }}` may only carry genuinely dynamic computed values the stylesheet cannot know (measured positioning, per-item depth such as `--admin-nav-depth` in the entity navigation). Colors, spacing, typography, radii, shadows, and durations never appear in JSX.
- **Hand-written `var(--bezny-…)` references** in TSX or SCSS source. Consume the exported Sass variables and validated accessors; only the token layer maps may define names.
- **Raw design values above the foundational layer** — no literals in logical/structural/control maps, no magic pixel/rem numbers in component declarations outside tokens and documented layout mechanics.
- **Global stylesheets** outside the package style entry, `!important` without a documented reason (forced-colors and platform-reset exceptions must be commented), and descendant-selector reach-ins that replace module classes.

## Required

- `*.module.scss` beside the component, paired with a `-appearance.scss` control-token file: definitions map, pure `token()` accessor, `declarations()` mixin. The component consumes exported variables, never raw maps.
- Meaningful camelCase class names that describe the component's domain (`progressStatus`, `collectionRecords`), not generic wrappers.
- Typography in `rem`; colours and effects through structural tokens; both themes and forced colors considered before a style is "done".
- Tests: token compilation/reference completeness for new tokens, emitted-CSS assertions for new declarations, and browser checks when contrast, theming, or responsive geometry changed (`reviewing-interface-design`, `CONTRAST.md`).

## Why the boundary exists

Runtime theming — OS-following defaults, `.bezny-light`/`.bezny-dark` rebinding, nested theme boundaries, forced colors — depends entirely on the CSS-custom-property chain the token layers emit. Utility frameworks and CSS-in-JS style _instances_ instead of _tokens_: they cannot rebind per theme boundary, they bypass the validated accessors, and they make the emitted-token tests meaningless. When a style seems to need them, the actual need is almost always a missing token: add it in the right layer instead (`using-scss-tokens` workflow).
