---
name: anarki-design
description: Build and verify Anarki product interfaces using the installed design system. Use for screens, components, forms, charts, layout, styling, motion and UI review in this project.
---

# Anarki design

## Establish the reference before editing

Find the application package that owns the UI. Resolve `@anarkidev/design/package.json` there and read the installed `kit/AGENTS.md`. Check the package version and lockfile. If a dependency is missing, restore the pinned version before styling. Respect the host project's instructions and the user's explicit decisions. Report unresolved conflicts.

For every changed screen, map each region to a template and named components using `kit/public/components.json`. Inspect the matching HTML and Blood functions, both WebP screenshots and the MP4 under `kit/public/media/`. If playback is unavailable read `kit/public/walkthroughs.txt`. Record the mapping in the implementation summary. Preserve existing behavior, routes, data and accessibility.

## Implement from the installed system

- Load the actual ui.css, then forms.css, and the shared ui.js once per document. Keep Archivo and its license. Apply a-page at the page root and a-form-white, a-form-black or a-form-red to the matching regions.
- Reuse the Blood helpers or port their exact markup, classes, semantics and behavior to the host framework. Use the same token names, layout, control heights, typography, spacing and motion. For dynamic selects call mountSelects after insertion when using the classic script.
- Use only existing tokens for new styling. No alternate palette, font stack, hardcoded spacing, token redefinitions, decorative gradients, extra shadows, outlined buttons or native replacement menus. Preserve intrinsic artwork in the selected component. Keep forms and sliders borderless at rest and focus indicators visible. Preserve reduced motion.
- If the system lacks a required pattern, show the nearest existing option and ask for approval before inventing a variant. Never silently substitute a UI library or modify vendor files. Preserve explicit exceptions in the change report.

## Verification required before handoff

1. Run `npm exec --offline -- anarki-design check <paths>` with actual paths covering the application shell, all affected UI components and their styles. Include the asset entry point. Scope to authored files, excluding generated output. Fix violations at the source. Never weaken the checker or omit failing files. Add the same command to the project's normal checks when within scope, preserving existing commands.
2. Run the host build and tests. For Blood run blood test, blood check, blood lint and blood build. Render at 375, 768 and 1440 pixels. Compare captures against the chosen references, including computed typography, spacing, colors and overflow. Exercise default, hover, keyboard focus, selected, disabled, error and empty states where applicable. Check Escape, reset, reduced motion and accessible labels.
3. Report the package version, reference mapping, commands, results, screenshots and any exceptions. A passing source check alone cannot establish visual fidelity. Mark unresolved checks as unverified. Do not claim compliance if a check fails or cannot run.
