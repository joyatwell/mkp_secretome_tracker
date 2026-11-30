# MKP Secretome Program Tracker — notes for future edits

Static single-page app for GitHub Pages. **No build step, no backend, no npm.** Open `index.html` directly or serve the repo root.

## Files
| File | Role |
|---|---|
| `index.html` | Markup for header, banner, 3 tabs, drawer, sync modal, update modal, and growth-factor popover. Static About-tab content (story with its patent credential line, science cards) and the link-preview meta tags live here. |
| `assets/styles.css` | Whole design system: tokens on `:root`, then components, then responsive rules. |
| `assets/data.js` | All editable data on `window.MKP`: `COLUMNS`, `DEFAULT_VENDORS`, `STEPS`, `STAGES`, `TIMELINE`, `GROWTH_FACTORS` (popover text), `RISKS`, `ASSUMPTIONS`, `DEFAULT_SHEET_URL`, `SCORECARD_DEFAULT`, `SCORECARDS`. |
| `assets/app.js` | One IIFE: CSV parse/serialize, Google Sheet sync, timeline model, renderers, events. |
| `assets/cell-journey.webp` / `.jpg` | Cell-journey illustration (HSC → MKP → megakaryocyte → platelets → growth factors → wound healing), cropped to 2000×532. Labels are HTML, positioned by `--x` percentages that match each stage's center in the image. Re-measure them if the image changes. |
| `assets/og-image.png` | 1200×630 link-preview image. The `og:`/`twitter:` tags assume the site is at `https://joyatwell.github.io/work-sample/`; update them if it moves. |
| `.nojekyll` | Stops GitHub Pages from running Jekyll. |

Scripts load in order `data.js` → `app.js`, as plain `<script>` tags (no modules, so `file://` works).

**Cache-busting:** `index.html` loads the CSS and JS with a `?v=N` query. Bump `N` on all three links every time `styles.css`, `data.js` or `app.js` changes, or visitors may keep stale files for a while after a GitHub Pages deploy.

## Visual design system ("Clean Biotech / Anthropic Light Mode")
- Canvas `#FAF9F6`, cards `#FFFFFF` with a `#E7E5E0` border, ink `#1C2430`, secondary text `#5A6577`.
- Accents: terracotta `#C86446` (primary, active tab, Stage 1), teal `#2E7D6B` (On Track, time saved, Stage 3), amber `#D97706` (At Risk, slip), cool gray `#64748B` (Queued). Stage 2 Gantt hue is `#3E6A8A`.
- Type: Inter for UI, Source Serif 4 for headings (Google Fonts, with system fallbacks).
- Use the CSS variables (`--terracotta`, `--teal`, `--amber`, `--gray`, `--s1..--s3`, …), not raw hex.
- Breakpoints are 1080, 860 (stage cards and science cards stack, and each deep-dive moves under its own card via `--o-d`/`--o-m` order vars), 720 (vendor table becomes stacked cards), and 480. The Gantt scrolls inside its own card on phones; the page itself never scrolls horizontally.

## Data structure
Vendor rows use exactly these columns, which are shared by the CSV template and the Google Sheet:
`Vendor, VendorType, Stage, CurrentStep, Status, TurnaroundTime, NextMilestone, ScopeSummary, Blocker, Mitigation`

Values are read loosely:
- `Stage`: the first digit found decides the stage ("Stage 2" or "2").
- `Status`: if it contains "risk" it is At Risk, "track" is On Track, "queue" is Queued.
- `CurrentStep` maps to the `STEPS` ladder (RFI → MSA/SOW → QA Qual → Study Start-Up → Active Execution → Data QC) by keyword (see `stepIndex`). "Queued" with no keyword means not started.
- `Blocker` is treated as empty when it is "None", "n/a", "-", or blank.

KPIs are derived from the vendor data:
- Active Vendors counts rows where `CurrentStep` maps to Active Execution.
- Flagged At Risk counts At Risk rows.
- Time Saved is the sequential finish minus the parallel finish, taken from `TIMELINE`. It is no longer a KPI card, but it is still used in the program update and the Gantt "saved" band.
- The dashboard has 4 KPI cards: Current Phase, Active Vendors, Flagged At Risk, Next Stage Gate. Each shows a `.kpi-pop` detail panel on hover or focus (tap on phones): the stage status, the names of active vendors with their next milestone, each at-risk vendor with its blocker and mitigation, and the Stage 1 kill criteria.

`MKP.TIMELINE` is in months, where Month N spans `[N-1, N)`. Each row has `par` and `seq` windows, each with `con` (contracting) and `exe` (execution). The slip simulator works like this:
- The animal lead time runs from `lead[mode].leadStart` for `quotedWeeks + slip` weeks.
- Dosing needs that lead time to finish `acclimMonths` before the Wound-Healing CRO `exe` start.
- Any overrun shifts every segment and gate that starts at or after that point.
- In parallel mode this gives about 9 weeks of buffer, so total lead time can reach 4 months before Stage 2 moves.

## Tabs and views
- Tab order is About the Project → Program Dashboard → Vendor Tracker (`VIEWS` in `app.js`), and the page **lands on About the Project** unless the URL has `#dashboard` or `#vendors`.
- Dashboard: KPIs, "Generate Month 5 Program Update" (plain text built by `buildUpdate()` from the vendors, the timeline and the current slider scenario), stage cards, Gantt plus simulator, and the risk register with assumptions.
- Vendor Tracker: filters, table, drawer, and the weighted selection scorecard.
  - `SCORECARDS` is keyed by the exact `Vendor` name, and only vendors already awarded a contract have one.
  - Clicking a row (or an "Awarded vendors" pill) switches the scorecard and highlights the row. The drawer has a link down to it. Vendors without a scorecard show "selection not started".
  - Candidates are anonymized as Vendor A/B/C plus a descriptive type. Never put real company names on scored columns.
  - Totals come from the weights, and candidates are ranked by score.
- Tabs are pill buttons with icons. The active tab is filled terracotta, and the tab bar is white and sticky with a soft shadow.
- About: origin story (ending in a slim one-line patent credential that cites only US 2014/0205582 A1, matching the resume, and links the PDF), the cell-journey figure (full width, scrolls sideways inside its card on phones, links to the full-size JPG, with clickable growth-factor tags in its labels), and science cards. The science cards stay short. Extra detail sits behind `.more-btn` expanders: "Why this could beat current care" and "What is an MKP?". Growth-factor tags open a popover, which becomes a bottom sheet at ≤720px. Keep the expanders text-only. The one illustration is the cell-journey figure. The inventor name stays as published ("C. Chananukul"), with a name-change note.

## Google Sheet sync
- `MKP.DEFAULT_SHEET_URL` (in `data.js`) is auto-synced on every page load. The built-in data renders first and stays as the fallback.
- A link pasted in the modal is saved to `localStorage` (`mkp.sheetUrl`) and overrides the default in that browser only. "Reset to Default" clears it and re-syncs the default sheet.
- `/pubhtml` and `/edit#gid=` links are rewritten to their CSV export URLs.
- Parsing follows RFC 4180, so quoted commas, `""`, and embedded newlines are handled. Headers are matched ignoring case and spaces.
- Any failure falls back to `DEFAULT_VENDORS` and shows an error badge.
- Sheet text is always HTML-escaped (`esc`) before it is rendered.

## Conventions
- Keep it vanilla ES5-ish JS with no dependencies. Always pass user or sheet data through `esc()` before putting it in `innerHTML`.
- For quick checks, the console exposes `MKP._test` (`parseCSV`, `toCSV`, `rowsToVendors`, `computeTimeline`, `toCsvUrl`).
