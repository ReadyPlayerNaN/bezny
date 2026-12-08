---
name: designing-for-mobile-and-touch
description: Design and review Bezny layouts and controls for mobile viewports and touch input. Use when changing responsive behavior, shell layout, controls, or anything that must work on narrow screens, coarse pointers, or small touch targets.
metadata:
  author: bezny
---

# Designing for mobile and touch

Bezny is a React and TypeScript UI framework for admin interfaces. This skill belongs to this project only. Admins work from phones on real backends; compact is a first-class mode, not a shrink of the desktop.

## Bezny viewport facts

- Breakpoints are tokens, not literals: compact from 40rem, wide from 64rem. Media queries cannot resolve CSS custom properties — use the validated viewport mixins (`viewports.at-least` / `viewports.below`) from `@bezny/base/viewports`; never duplicate breakpoint values or detect viewports in JavaScript.
- Content gutters are structural tokens (`admin-gutter-mobile` / `-compact` / `-wide`); the shell rebinds `--shell-content-gutter` per breakpoint.
- Touch controls are `control-height-touch` (48px); compact controls (`control-height-small`/`-compact`) exist for dense desktop chrome, not for coarse pointers.
- The shell swaps sidebar navigation for a drawer below wide; keep that contract — do not reintroduce hover-revealed desktop navigation on compact.

## Layout rules

- Design the compact presentation first, then enhance at wide. Stacking, wrapping, and full-width rows are the base state; multi-column is the enhancement.
- Primary actions stay within thumb reach on scroll: header actions on compact live in the top bar, bulk actions in the fixed bottom selection bar. Keep those anchors stable.
- One column axis: no horizontal page scroll, no fixed-width panels wider than the narrow viewport; tables go through the scroll-area wrapper or collapse to entity rows.
- Overlays use `100dvh` (not `vh`) and contain overscroll; full-bleed surfaces respect `env(safe-area-inset-*)` (the login screen is the precedent).
- Lists and forms keep working at 200% zoom and with platform text scaling: everything is `rem`, nothing blocks zoom.

## Touch rules

- Coarse pointers get `control-height-touch` targets and real spacing between adjacent targets; fine pointers may use compact heights. Prefer size via tokens over `@media (pointer)` forks when one size serves both.
- Hover is an enhancement only: gate purely visual hover under `(hover: hover)` where it would misfire on touch, and never place functionality behind hover alone.
- `touch-action: manipulation` on controls to kill double-tap delay; set `-webkit-tap-highlight-color` intentionally where custom chrome needs it.
- Drag interactions (row selection drag, sliders) keep tap/click and keyboard alternatives (`auditing-accessibility`).
- `autoFocus` is desktop-only behavior: at most one primary input, never on mobile.
- Gestures respect the platform: pull-to-refresh and swipe navigation survive unless a surface explicitly contains them (`overscroll-behavior`), and containing them needs an in-surface alternative.

## Forms on touch

- Correct `type` and `inputmode` (`email`, `tel`, `numeric`, `decimal`) so the right keyboard appears; spellcheck off for emails, codes, usernames.
- Errors stay inline next to fields and survive virtual-keyboard resizing (fields scroll into view, never obscured by the keyboard or sticky bars).
- Dates and choices prefer the native pickers/`select` on touch; custom Radix popovers must be thumb-operable and dismissible by drag or back.

## Verification

- Exercise the changed flow at narrow width with coarse pointer emulation and at desktop with fine pointer; both themes; reduced motion (`respecting-the-platform`).
- The header-reflow and entity-navigation browser checks cover shell reflow contracts — extend them when adding new responsive behavior instead of relying on manual testing alone.
