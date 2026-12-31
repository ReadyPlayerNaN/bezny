---
name: implementing-components
description: Build or modify public Bezny React components, inputs, fields, variants, wrappers, compound parts and providers. Start before choosing an implementation, even for TSX-only changes or reuse of existing styles. Verify behavior, design-system integration, documentation and demo before committing.
---

# Implementing Bezny components

## Before choosing an implementation

1. Read the package exports, reference entry and closest existing component, including its tests and demo. Define acceptance checks for each requested export from the user’s task, not the proposed markup. Identify value format, empty and invalid values, interactions, focus, accessible name and expected appearance where applicable.
2. For visible UI, load [SCSS](../styling-with-scss/SKILL.md), [tokens](../using-scss-tokens/SKILL.md), [platform](../respecting-the-platform/SKILL.md), [accessibility](../auditing-accessibility/SKILL.md), [touch](../designing-for-mobile-and-touch/SKILL.md) and [review](../reviewing-interface-design/SKILL.md) now. Reusing an existing class or changing only an input type does not waive this step.
3. Check for an existing Bezny abstraction and a suitable Radix primitive. Read the primitive’s documentation before integration. Preserve Radix behavior when suitable; otherwise identify why native behavior or another implementation is needed. Keep inputs provider-free and RHF registration in fields.

## Check the rendered parts

Trace each visible part and state to its SCSS module, appearance declarations and token chain, or identify what the platform owns. Inspect inherited styles even when absent from the diff. Reuse shared tokens where they cover the design; add missing styling through the four layers, not a duplicate stylesheet per export.

For example, a slider needs a usable track, fill, thumb and focus indication. A themed text-input border proves none of these. Check arrow-key stepping, limits, pointer operation and disabled behavior. For a color picker, distinguish the visible swatch and focus treatment from the OS dialog. Test the surface Bezny controls; do not claim to have tested inaccessible OS UI.

## Before committing each slice

- Exercise real interactions, not just element types or prop forwarding. Test controlled updates through callbacks, uncontrolled edits, keyboard and focus, accessible semantics, boundary cases and form submission as applicable.
- For visible UI, add or update the demo and run the review and accessibility workflows against rendered output. Inspect each distinct control in a real browser at desktop and narrow touch sizes, in light and dark themes. Check forced colors, focus, disabled and invalid states where applicable. Verify theme overrides reach the relevant parts using computed styles or visual comparisons. JSDOM cannot establish this.
- Check the staged diff for exports, tests, demo and exact-name package reference entries. Include purpose, example, required context, interaction and a real exported alternative with a reason. Run relevant lint, type, build and test checks.
- Record evidence per component in the verification summary: behavior checked, styling ownership, browser results and any limitations. Share evidence across components only for genuinely shared behavior. If a required check fails or cannot run, report the specific gap and leave the slice uncommitted. Do not mark an unrun check as passed.
