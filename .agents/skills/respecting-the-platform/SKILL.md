---
name: respecting-the-platform
description: Apply Bezny's platform-respect design philosophy when making visual or interaction decisions. Use when choosing aesthetics, typography, colors, motion, or native-vs-custom behavior; when tempted to override OS conventions; when someone asks for a "distinctive" look.
metadata:
  author: bezny
  adapted-from: https://github.com/anthropics/skills (frontend-design — philosophy deliberately inverted)
---

# Respecting the platform

Bezny is a React and TypeScript UI framework for admin interfaces. This skill belongs to this project only.

Bezny is a guest on the user's platform. Running on a Linux desktop, it behaves like a desktop tool: precise pointer, keyboard-first flows, system scrollbars, window-level chrome. Running on an iPhone, it behaves like a good iOS web citizen: safe areas, `dvh`, momentum scrolling, thumb reach, no hover-only paths. On Windows High Contrast, it gets out of the way. **Where platform convention and Bezny aesthetics conflict, the platform wins.** Bezny's identity is consistency, restraint, and correctness — not a branded look imposed over the OS.

This inverts Anthropic's `frontend-design` skill on purpose: we keep its craft — deliberate hierarchy, typography, spacing rhythm, intentionality — and reject its goal of distinctive branded aesthetics that override defaults.

## OS preferences are features, not obstacles

- **Color scheme:** the OS light/dark setting is the default theme; `.bezny-light`/`.bezny-dark` classes only override explicitly. Never assume a theme.
- **Reduced motion:** honored everywhere; motion is an enhancement, never the carrier of meaning.
- **Forced colors:** every colour-carried signal has a non-colour fallback (outlines, text, state attributes); use the forced-colors tokens and focus rules.
- **Text scaling:** everything is `rem` so platform text size works; never disable zoom, never set fixed root font size.

## Platform behavior within Bezny

- Use suitable Radix primitives for interactive behavior, preserving their semantics and event handling. Use semantic HTML for straightforward elements or when no suitable primitive exists. A native input type alone is not a reason to bypass a suitable primitive.
- Native pickers and inputs on touch platforms beat custom popovers unless the domain needs more.
- Do not fight the browser: no rubber-band suppression without cause, no custom scrollbars on scrollable regions the platform already styles, no blocking paste, zoom, autofill, or password managers.

## Input modality decides affordances

- Fine pointer: hover and active states, compact controls, keyboard shortcuts and the command palette.
- Coarse pointer: touch targets, drawer navigation, bottom-anchored bulk actions, no hover-dependent discovery (`designing-for-mobile-and-touch`).
- Keyboard: visible focus, skip paths, predictable tab order — on desktop this is the primary mode, not an accessibility afterthought.

## Visual craft within the system

- Hierarchy through real heading levels and the rem type scale; one accent colour doing one job; spacing rhythm from the spacing tokens instead of arbitrary gaps.
- States are designed, not accidental: hover, active, focus, loading, error, empty — each exists on purpose and in both themes.
- Restraint over decoration: if a visual choice would fight a platform pattern (custom scrollbars on iOS, non-native pickers on Android, branded checkboxes in forced colors), delete the choice.
- Localized content reflows: strings lengthen (german) and shorten, direction flips to RTL — plan for both before styling (`Intl.*`, i18next; no hardcoded formats).

## When asked for a "distinctive look"

Translate the request into system work: tighten hierarchy, improve state coverage, strengthen contrast, refine motion — never a custom skin that overrides platform controls or the token chain. If a genuine visual direction is wanted, it belongs to the host application built on Bezny (the demo's editorial branding is the boundary example), implemented through theme overrides at the declared boundaries — never inside `@bezny/base` or `@bezny/admin` component styles.
