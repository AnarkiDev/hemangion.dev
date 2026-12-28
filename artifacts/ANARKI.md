# HEMANGION interface review

The project uses the pinned **@anarkidev/design 0.8.0** review draft. The installation includes the [project skill](../.agents/skills/anarki-design/SKILL.md), [dependency](../package.json) and [lockfile](../package-lock.json). The project uses the previously approved flow editor variant.

## Reference mapping

| Screen or region | Installed composition | Catalog components and use |
| --- | --- | --- |
| [Website](http://127.0.0.1:5173/hemangion.html) introduction | Hemograph, `hemograph_page` | `product_header`, `product_mark`, `split_wordmark`, `product_intro`, `product_footer`, `links` and `buttons`. The sticky header uses the compact copy action from `agent_header()`, a status notice and the kit modal for manual copying. |
| Workflow gallery | Hemograph | `expandable_viewport`, `icon_tabs`, `inline_selector`, `performance_indicator`. The viewport embeds the approved editor cards, ports, labels, menus and Settings edit dialogs. The Hemograph section heading introduces the taller viewport. Icon tabs select use cases and the inline selector changes node count. The disclosure gives live counts and interaction instructions. |
| Developer guide | Docs, `docs_page` | `site_header`, `site_nav`, `api_intro`, `api_schema`, `segments`, `buttons`, `details`, `site_footer`. The snippets use the installed package and embedded editor. The current Docs link leads to Quickstart. The other links open Benchmarks and Gallery. The secondary action opens the editor. |
| Recorded comparison | Hemograph | `benchmark_panel`, `benchmark_controls`, `inverse_controls`, `comparison_metrics`, `comparison_bars`, `technical_disclosure`. Buttons change graph size and operation. Median and p90 ratios divide xyflow time by Hemangion time. The raw download preserves missing comparisons. |
| Brain | Hemograph | `chart_workspace` uses a full-width canvas below the hero, compact telemetry and reset control. The requested single synaptic network replaces the layout selector and node cards. Pause and resume use the workspace button treatment. |
| [Editor](http://127.0.0.1:5173/) and [embedded editor](http://127.0.0.1:5173/?embed) | Approved editor variant of Hemograph and Settings | `chart_workspace`, `product_mark`, `product_header`, `links`, `buttons`, `card`, `notice`. Workflow commands use ghost buttons and the compact secondary action runs or stops a preview. Existing canvas coordinates, node ports, resize handles, connections, guides and minimap retain the editor's interactions. |
| Options, workflow and edit dialogs | Settings, `settings_page` | `workspace_editor`, `preferences`, `segments`, `fields`, `select_pair`, `switch`, `checkbox`, `notice`, `buttons`, `modal`, `disclosure`. Dynamic selects use the bundled combobox and listbox. |

The browser host ports the templates from the installed HTML and Blood functions. The existing Blood WebAssembly module handles graph layout and geometry. Shared UI CSS, forms CSS, UI JavaScript, the Hemograph stylesheet, Archivo and its license are copied byte for byte. The editor uses the white and black surfaces. The site uses the black surface and a single inverse red benchmark section.

The user approved the editor variant. This covers the canvas tools, compact controls attached to the graph and editor-specific inputs for content, file and color. The editor keeps user-defined colors, imported artwork and original integration logos. The template artwork and market-specific scripts are replaced by the product's graph examples and measurements. Vendor files and checker rules are unchanged.

## Comparison

Reviewed the desktop and phone WebP references and MP4 walkthrough frames for Hemograph, Settings and Docs. The installed media index gives source revision `f76f8a1769309851b3448b136c902f0da9574ab7ae5b074001ce5e5e9778a870` and media revision `234bb59bd611648d47e0a3e274f13c07b845776b8ab2c72b807e814faa7343fa`.

[Browser tests](../tests/website.spec.js) render the three installed reference pages at each width. They compare computed type, colors, horizontal padding, gaps, corner radii, minimum heights and viewport geometry. The gallery height and brain dimensions are checked against the requested layout changes separately. The gap below the introduction is one `--space-4` token. Tests check overflow separately. The editor fields, segments, switches and select are compared with the Settings controls. The compact action is compared with the installed agent header markup rendered with the shared application styles. The guide shell has its own button spacing and is excluded from the application. Screenshots use reduced motion for reproducible frames. The approved editor has its own layout.

| Viewport | Website | Editor | Dark | Settings | Computed comparison |
| --- | --- | --- | --- | --- | --- |
| 375 × 812 | [PNG](website-375.png) | [PNG](editor-375.png) | [PNG](dark-375.png) | [PNG](settings-375.png) | [Comparison](metrics-375.json) |
| 768 × 1024 | [PNG](website-768.png) | [PNG](editor-768.png) | [PNG](dark-768.png) | [PNG](settings-768.png) | [Comparison](metrics-768.json) |
| 1440 × 900 | [PNG](website-1440.png) | [PNG](editor-1440.png) | [PNG](dark-1440.png) | [PNG](settings-1440.png) | [Comparison](metrics-1440.json) |

The [375 px](docs-375.png), [768 px](docs-768.png) and [1440 px](docs-1440.png) docs captures use the developer guide layout. The [release tests](../tests/release.spec.js) compare computed styles with the installed Docs page and exercise keyboard control, copy, navigation, installation URL and disclosure states.

[Header tests](../tests/headers.spec.js) check single-row layout, control sizes, current state, keyboard focus, routes, sticky offsets, preview controls and the selectable prompt when clipboard access fails. They cover 320, 375, 768 and 1440 px and constrain the desktop header to content widths of 320, 530 and 531 px. The shared header uses `a-header`, `a-nav`, `a-link` and one secondary `a-button`. The H returns home. The footer retains the Anarki destination.

The respective wordmark sizes were 45, 92.16 and 172.8 px. Product gutters were 20, 30.72 and 57.6 px. The compact secondary buttons measure 44 × 44 px on phones. At 768 and 1440 px the buttons have 16 px horizontal padding and a 44 px minimum height. Select triggers retained a 48 px minimum height.

The gallery opens with a 13-node AI research workflow. The app network uses data-driven routing animation. Sales retains the original lead example. Use the numeric presets to try 9 to 241 nodes. Zoom to read densely packed cards. Tests exercise every size, switching use cases after moving a node, modal editing, wiring, undo, draft retention, pinch zoom, keyboard focus, reduced motion and isolation from saved data.

AI media shows four original illustrations and two silent, pre-rendered WebM animations inside the approved editor cards. These are sample outputs. There is no live generation service. Playback stops when clips leave the viewport. Reduced motion starts with the clips paused. View the [375 px](media-375.png), [768 px](media-768.png) and [1440 px](media-1440.png) captures.

The [852 × 854 capture](brain-852.png) shows the neural mesh at the annotated viewport size. Its circular neurons and curved connections use Anarki signal and text colors. Blood computes the wave through all 4,096 vertices. Drawing the static mesh separately lets the animation update only the signal layer. The browser tests exercise mouse, keyboard and touch activation, pause, reduced motion, Shift-drag, Escape, zoom, reset and focus return. The gallery retains its own graph.

Run `npm run profile:brain` to reproduce the [animation profile](brain-profile.json). The larger canvas averaged 59.96 to 60.01 animation callbacks per second in the six signal and pan trials at 375, 852 and 1440 px. Each measurement samples 120 requestAnimationFrame intervals after ten warmup intervals in local headless Chromium at device scale 1. Pan sends one alternating arrow key event per frame. These timings describe browser callback cadence on this machine and do not measure display hardware or compare against xyflow.

## Public identity

The [identity sheet](identity-80.png) shows light and dark 16 and 32 pixel favicons, opaque touch and launcher icons, the circular mask and reduced previews. The [screen comparison](screens-80.png) shows the homepage, docs, light editor, settings and dark editor at 375, 768 and 1440 pixels from top to bottom. Full-size captures and metrics are linked above.

The kit’s Icons & sharing reference supplies the composition and icon proportions. The [generator](../scripts/share.js) uses Hemangion’s existing split H, Archivo, the installed palette and the synthetic network on the public homepage. The square composition places the network below the title. No saved editor data is used. The visible mark fits within a radius of 36.4% of the maskable icon width, inside the 40% limit.

| Canonical path | Wide artwork |
| --- | --- |
| [Home](https://hemangion.dev/) | [Flow engine](../public/hemangion-engine-v2.png) |
| [Docs](https://hemangion.dev/docs/) | [SDK guide](../public/hemangion-docs-v2.png) |
| [Editor](https://hemangion.dev/editor/) | [Flow editor](../public/hemangion-editor-v2.png) |

[Square thumbnail](../public/hemangion-thumbnail-v2.png) · [Manifest](../public/manifest.json) · [Head generation](../scripts/social.js)

The earlier share URL remains available. Run `npm run share` to regenerate the current artwork before building. Use new file names for changed artwork. The built alias pages share the canonical home or docs head. The distributed SDK keeps a relative icon and uses its consumer’s origin.

## Verification

```sh
npm install https://anarki.dev/design/anarkidev-design-0.8.0.tgz
npm exec --offline -- anarki-design init
npm exec --offline -- anarki-design check public/index.html public/hemangion.html public/mark.svg public/style.css public/demo.css public/flow.js src website scripts/website.js public/ui.css public/forms.css public/product.css public/ui.js public/docs.html public/docs.js public/templates.css scripts/publish.js scripts/package.js scripts/social.js scripts/serve.js scripts/share.js public/favicon.svg public/manifest.json
npm run build
npm exec --offline -- anarki-design identity dist/index.html dist/hemangion.html dist/docs.html dist/docs/index.html dist/editor/index.html
npm run check-install
npm test
(cd engine && blood test --engine native --release && blood check && blood lint)
```

- The source checker passed for 29 authored files. All five built HTML files passed the identity checker. The source checker excludes SVG and JSON by extension. The installation tests verify the manifest, images and headers separately. The product mark is also inline in the checked HTML. All seven copied assets matched the package byte for byte.
- Blood built the release WebAssembly module, passed all 13 tests in the normal and native runs, passed check and reported zero lint findings. All 9 Node tests and 65 Chromium tests passed.
- Browser coverage includes Tab, Enter, arrows, Space, Escape, keyboard focus return, pointer hover, disabled and selected states, long names, reduced motion, scale and reset, touch panning, empty workflows, invalid imports, engine failure and retry, downloads, persisted themes, saved edits and React, Svelte and Vue embeds.
- Local HTTP checks returned 200 for all three routes, the scripts, stylesheets, font, license and WebAssembly. Verification used Chromium. The crawler tests use X, Facebook and Slack user agents with JavaScript disabled. Native social app presentation, Safari and Firefox remain untested.

## Editor theme library

The editor reuses the Settings template’s workspace preview, preferences, field, select, segmented control, switch, disclosure, button and notice patterns in the approved editor panel. The miniature graph follows the live preview. User-defined colors apply to the graph. The controls retain the installed light and dark surfaces with optional signal toolbars. The marketing page stays independent.

| Width | Theme panel | Applied Graphite |
| --- | --- | --- |
| 375 | [Panel](themes-375.png) | [Editor](graphite-375.png) |
| 768 | [Panel](themes-768.png) | [Editor](graphite-768.png) |
| 1440 | [Panel](themes-1440.png) | [Editor](graphite-1440.png) |

[Theme tests](../tests/themes.spec.js) exercise preview and cancellation, saving both palettes, automatic system changes, tab synchronization, keyboard focus, reset, duplicates, deletion, invalid colors, JSON export and import, HTML-safe labels, responsive sizing, workflow isolation and website isolation. The source check and full test suite were rerun with the themes panel. The interaction measurements below predate that panel.

## Interaction profile

```sh
node bench/interaction.js --studio --anarki
node bench/interaction.js --effects --anarki
```

Median Chromium main-thread task time in milliseconds across five trials. Each drag and pan uses 30 pointer steps. Zoom uses ten wheel events. Each number covers the entire interaction and excludes time spent waiting between tasks.

| Nodes | Mode | Drag | Pan | Zoom | Overview pan |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1,000 | [Default](studio.json) | 45.99 | 39.23 | 22.50 | — |
| 1,000 | [Effects](effects.json) | 66.20 | 38.03 | 25.45 | — |
| 10,000 | Default | 48.65 | 39.43 | 22.23 | 29.68 |
| 10,000 | Effects | 84.28 | 43.24 | 27.13 | 27.47 |

The website uses the [existing recorded engine benchmark](../bench/REPORT.md). For example, the 151.82× median ratio applies to an indexed visible-node query on a 10,000-node grid. It excludes index construction and rendering. There is no general 100× speedup claim.
