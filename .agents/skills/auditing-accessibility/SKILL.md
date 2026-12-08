---
name: auditing-accessibility
description: Audit and improve accessibility in Bezny following WCAG 2.2. Use when creating or changing components or screens, when asked for "a11y audit", "WCAG compliance", "screen reader support", "keyboard navigation", or "make accessible".
metadata:
  author: bezny
  adapted-from: https://github.com/addyosmani/web-quality-skills (MIT, WCAG 2.2 workflow)
---

# Auditing accessibility

Bezny is a React and TypeScript UI framework for admin interfaces. This skill belongs to this project only.

## Evidence-led workflow

1. Automated pass first: axe or Lighthouse against the rendered demo (or the browser regression fixtures). Use failing rendered nodes to localize the affected component instead of searching the repository for generic patterns.
2. Inspect the accessibility tree: names, roles, states, landmarks, heading order.
3. Exercise the affected flow with the keyboard only: reach it, operate it, escape it.
4. Fix the source, then rerun the same audit and the same keyboard flow.

Automated tools catch only a subset of barriers. A score of 100 is not WCAG conformance, and a low score never replaces issue-level evidence.

## Bezny contracts (non-negotiable)

- **Radix first.** Supported behavior — focus management, keyboard navigation, dismissal, states, semantics — belongs to the primitive. Never rebuild or bypass it; preserve its required structure, props, refs, and event composition.
- **Names.** Icon-only controls expose accessible labels (`IconButton`/`Icon` label props); decorative icons and placeholders are `aria-hidden`; images carry `alt` (empty when decorative).
- **Announcements.** Exactly one polite `output` per loading region (`docs/loading-states.md`); errors use `role="alert"`; the activity dot alone stays unannounced.
- **Busy regions.** Retained-content regions set `aria-busy` while reloading; initial-loading placeholders are `aria-hidden` and `inert`.
- **Fields.** RHF field wiring: associated label, `aria-describedby` for help, `aria-invalid` on failure, focus moved to the first error.
- **Focus.** Visible `:focus-visible` rings ≥ 3:1 against every background they land on (the light/dark rings in `CONTRAST.md`); focus restoration after retry and actions follows the return-focus contracts; no keyboard traps.
- **Colour is never the only signal.** Selection, errors, and status pair colour with text, icon, or state attributes. Measured contrast lives in `packages/base/CONTRAST.md`.

## WCAG 2.2 essentials that bite admin UIs

- **Target size:** interactive targets ≥ 24×24 CSS px minimum; coarse pointers get Bezny's `control-height-touch` (48px).
- **Focus not obscured:** sticky headers, selection bars, and overlays must not hide the focused element; use `scroll-margin-*` around scrolling lists.
- **Dragging:** any drag gesture (row reordering, sliders) needs single-pointer and keyboard alternatives.
- **Never block paste** in inputs, including passwords; login flows offer alternatives to cognitive tests (the demo signs in with credentials, social mocks, and a restore token — keep it that way).
- **No redundant entry:** forms reuse known values instead of re-asking.
- **Consistent help and navigation:** repeated mechanisms keep their relative order across screens.
- **Text alternatives:** media has captions, transcripts, or descriptions as applicable.

## Manual checklist (run per affected flow)

- [ ] Keyboard-only: every action reachable and operable; focus order follows visual order
- [ ] Screen reader spot check: names, roles, states, announcements correct (VoiceOver/NVDA/Orca)
- [ ] 200% zoom and narrow viewports: no loss of content or function
- [ ] Forced colors (Windows High Contrast): every signal survives (outlines, text, state attributes)
- [ ] Reduced motion: no required information conveyed by animation alone
- [ ] Both themes: contrast holds; run the interaction-contrast and theme browser checks when colours or states changed

## Reporting

Group findings by file with `file:line`, ordered critical → serious → moderate:

- Critical: missing labels, missing accessible names, contrast failures, keyboard traps, invisible focus
- Serious: heading/landmark breaks, non-descriptive links, timing without controls, missing loading/error announcements
- Moderate: inconsistent navigation order, missing `translate="no"` on identifiers, soft target sizes on fine pointers
