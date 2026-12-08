---
name: reviewing-interface-design
description: Review Bezny UI changes against the project interface guidelines. Use when building or reviewing components, screens, chrome, or styles; when asked to "review my UI", "audit design", "check UX"; before committing any slice that changes what users see.
metadata:
  author: bezny
  adapted-from:
    - https://github.com/vercel-labs/web-interface-guidelines (Vercel Web Interface Guidelines)
    - https://github.com/emilkowalski/skills (design-engineering motion rules)
---

# Reviewing interface design

Bezny is a React and TypeScript UI framework for admin interfaces. This skill belongs to this project only.

Review every change a user can see: components in `@bezny/base`, screens and chrome in `@bezny/admin`, and the demo. Read the changed TSX together with its SCSS module and appearance file, check all groups below, and report findings grouped by file as terse `file:line` lines. State the issue and location; explain only when the fix is not obvious.

## Accessibility

Run `auditing-accessibility` for the full workflow. At review speed, at minimum: icon-only controls carry accessible labels; form controls have programmatically associated labels; semantic HTML before ARIA; async updates announce politely and exactly once; headings stay hierarchical; decorative icons are `aria-hidden`.

## Focus and interaction states

- Visible `:focus-visible` ring on every interactive element; never remove outlines without replacement. Bezny binds focus tokens and carries a forced-colors variant (`tokens/_forced-colors-focus.scss`).
- Hover and active states on every interactive control, more prominent than the rest state.
- `:focus-within` for compound controls; sticky chrome must not cover the focused element (`scroll-margin-*` where content scrolls).
- Keyboard operation on interactive elements; Radix owns supported behavior — never rebuild what the primitive supplies.

## Forms

- Every field wires its label, description, and error IDs through the RHF field conventions (`aria-invalid`, error `role="alert"`, focus moving to the first error).
- Inputs set `autocomplete`, correct `type`, and `inputmode`; paste is never blocked.
- Placeholders end with `…` and show the expected pattern; submit controls stay enabled until the request starts.

## Animation and motion

- Every animation answers: does it aid comprehension, and how often will it be seen? Never animate keyboard-initiated actions.
- Motion is added under `prefers-reduced-motion: no-preference` and removed or replaced under `reduce` (Bezny precedent in skeleton, button spinner, and the activity dot).
- Animate `transform` and `opacity` only; list transitioned properties explicitly, never `transition: all`; set an explicit `transform-origin` (popovers from the trigger edge).
- Entries start near-final (`opacity: 0` with `scale(0.95)`), never from `scale(0)`.
- Animations are interruptible; decorative loops stop under reduced motion.

## Typography and content

- Font sizes, line heights, and typography icon sizes use `rem` through tokens.
- `…` not `...`; curly quotes; non-breaking spaces between values and units and inside shortcut pairs; `font-variant-numeric: tabular-nums` for numeric columns; `text-wrap: balance` or `pretty` on headings.
- Long content has a plan: truncation, clamping, or `overflow-wrap`; flex children need `min-inline-size: 0`.
- Empty states are designed (see the default list empty state), never broken markup.

## Layout, viewports, and touch

- Responsive behavior goes through the validated viewport mixins and tokens, not JS measurement. Run `designing-for-mobile-and-touch` for the full rules.
- Full-bleed surfaces respect `env(safe-area-inset-*)`; no horizontal overflow; overlays contain overscroll.
- Coarse pointers get real touch targets (`control-height-touch`), and hover is never the only path to functionality.

## Theming and contrast

- Every colour decision works in both themes and under forced colors; colors come only from tokens.
- Text contrast ≥ 4.5:1, UI contrast ≥ 3:1. Measured expectations and the brand-text/brand-fill split live in `packages/base/CONTRAST.md`; the interaction-contrast and theme browser checks verify them.
- `color-scheme` and `theme-color` are owned by the shell/theme styles — do not fight them locally.

## Locale

- Format dates, times, numbers, and currencies through `Intl.*`, never hardcoded patterns.
- UI strings come from i18next namespaces; literal `defaultValue`s are fallbacks, not the source. Wrap identifiers and code tokens with `translate="no"`.

## State and navigation

- Shareable state lives in the URL (the listing query is the precedent); destructive actions confirm or undo, never fire immediately.
- Every async surface has loading, error, and empty presentations. Loading states follow `docs/loading-states.md`.

## Bezny-specific anti-patterns (flag every occurrence)

- Hand-written `var(--bezny-…)` references; raw design values above the foundational layer (`styling-with-scss`, `using-scss-tokens`).
- Tailwind or any utility-class framework; CSS-in-JS; inline `style` for design values.
- Meaningless names (`utilities`, `helpers`, misc containers); `!important` without a documented reason.
- A UI slice committed without its demo demonstration (AGENTS.md).
