---
version: alpha
name: ez-shop-admin-design-system
description: |
  A dense operational interface for managing the EZ Shop storefront. The admin shares the storefront's monochrome palette and flat surfaces but uses a tighter radius scale: square containers for tables, cards, and media; 6px menu rows; 12px form controls; 16px dialogs. Typography is Jost for display and Inter for interface text. Color is reserved for status, sale, success, and informational feedback.
colors:
  primary: "#111111"
  on-primary: "#ffffff"
  canvas: "#ffffff"
  soft-cloud: "#f5f5f5"
  ink: "#111111"
  charcoal: "#39393b"
  ash: "#4b4b4d"
  mute: "#707072"
  stone: "#9e9ea0"
  hairline: "#e5e5e5"
  hairline-strong: "#cacacb"
  sale: "#d30005"
  success: "#007d48"
  warning: "#db7706"
  info: "#1151ff"
typography:
  display-xl:
    fontFamily: "Jost"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: 0
  display-lg:
    fontFamily: "Jost"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: 0
  display-md:
    fontFamily: "Jost"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0
  heading-md:
    fontFamily: "Jost"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0
  stat-value:
    fontFamily: "Jost"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 1
    letterSpacing: 0
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  body-strong:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0
  label-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
  button-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0
  button-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0
  table-header:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0.05em"
  caption-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  utility-xs:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
rounded:
  none: 0px
  sm: 6px
  md: 12px
  lg: 16px
  full: 9999px
spacing:
  xxs: 2px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
  section-mobile: 24px
  section-tablet: 32px
  section: 64px
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: 8px 24px
    height: 40px
  button-secondary:
    backgroundColor: "{colors.soft-cloud}"
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: 8px 24px
    height: 40px
  button-outline:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: 8px 24px
    height: 40px
  input:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 8px 12px
    height: 36px
  data-table:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.none}"
  table-header:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.mute}"
    typography: "{typography.table-header}"
    rounded: "{rounded.none}"
  dialog:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 24px
  status-badge:
    backgroundColor: "{colors.soft-cloud}"
    textColor: "{colors.mute}"
    typography: "{typography.caption-md}"
    rounded: "{rounded.full}"
    padding: 2px 10px
  stat-card:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.stat-value}"
    rounded: "{rounded.none}"
    padding: 20px
  sidebar-item:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.md}"
    padding: 8px
  toast:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.none}"
  text-body:
    textColor: "{colors.charcoal}"
    typography: "{typography.body-md}"
  text-subtle:
    textColor: "{colors.ash}"
    typography: "{typography.caption-md}"
  text-disabled:
    textColor: "{colors.stone}"
    typography: "{typography.body-md}"
  divider:
    backgroundColor: "{colors.hairline}"
  divider-strong:
    backgroundColor: "{colors.hairline-strong}"
  status-sale:
    textColor: "{colors.sale}"
    typography: "{typography.caption-md}"
  status-success:
    textColor: "{colors.success}"
    typography: "{typography.caption-md}"
  status-warning:
    textColor: "{colors.warning}"
    typography: "{typography.caption-md}"
  status-info:
    textColor: "{colors.info}"
    typography: "{typography.caption-md}"
---

## Overview

The EZ Shop admin is a working surface, not a marketing page. It favors density, predictable alignment, and fast scanning. Pages are built from square-edged containers, hairline dividers, compact forms, and data tables. The same monochrome palette as the storefront keeps the product imagery and status colors visually dominant.

The admin deliberately uses a tighter shape language than the storefront. Tables, cards, stat panels, image containers, and media wells are square. Form controls use a 12px radius, dialogs use 16px, and buttons stay pills. This keeps the interface crisp without making dense screens feel soft or toy-like.

**Key characteristics:**

- Jost display type for page titles, section titles, and stat numbers; Inter for all interface copy
- Square containers for tables, cards, stat panels, and media
- 12px controls, 16px dialogs, 6px menu rows, full-pill buttons and badges
- 1px hairlines instead of shadows or elevation
- Semantic color only: sale, success, warning, info, and neutral status
- Tables and forms prioritize scanning and keyboard use over decoration

## Colors

### Core and surface

- **Ink** (`{colors.ink}` — `#111111`): Primary text, active navigation, primary buttons, and chart anchors.
- **Canvas** (`{colors.canvas}` — `#ffffff`): Page, card, table, dialog, and sidebar background.
- **Soft Cloud** (`{colors.soft-cloud}` — `#f5f5f5`): Hover rows, muted fills, secondary buttons, skeleton blocks, and icon tiles.
- **Hairline** (`{colors.hairline}` — `#e5e5e5`): Default 1px border for tables, cards, inputs, and dividers.
- **Hairline Strong** (`{colors.hairline-strong}` — `#cacacb`): Group separators and stronger outline controls.

### Text

- **Ink**: Headings, values, table cell text, and active nav.
- **Charcoal** (`{colors.charcoal}`): Body copy on long-form admin pages.
- **Mute** (`{colors.mute}`): Table headers, labels, helper text, breadcrumbs, inactive nav, and metadata.
- **Stone** (`{colors.stone}`): Disabled text and lowest-emphasis metadata.

### Semantic

- **Sale** (`{colors.sale}` — `#d30005`): Destructive actions, failed states, refunds, and negative values.
- **Success** (`{colors.success}` — `#007d48`): Paid, delivered, approved, active, and positive deltas.
- **Warning** (`{colors.warning}` — `#db7706`): Pending, processing, low stock, and attention states.
- **Info** (`{colors.info}` — `#1151ff`): Informational notices and neutral links.

Semantic colors are applied to text, icons, and thin borders. Status badges use a soft-cloud fill with semantic text; never a solid red or green pill.

## Typography

### Font families

- **Jost** — display and numeric voice. Page titles, section titles, stat values, and dialog headlines.
- **Inter** — interface and body voice. Navigation, tables, forms, buttons, labels, helper text, and paragraphs.

Both are open-source Google Fonts.

### Hierarchy

| Token                       | Size | Weight | Use                                      |
| --------------------------- | ---- | ------ | ---------------------------------------- |
| `{typography.display-xl}`   | 40px | 600    | Dashboard hero title                     |
| `{typography.display-lg}`   | 32px | 600    | Page title                               |
| `{typography.display-md}`   | 24px | 600    | Section title, dialog headline           |
| `{typography.heading-md}`   | 18px | 600    | Card title, panel heading                |
| `{typography.stat-value}`   | 36px | 600    | Metric numbers                           |
| `{typography.body-md}`      | 14px | 400    | Table cells, body copy, inputs           |
| `{typography.body-strong}`  | 14px | 500    | Nav items, emphasized values, row titles |
| `{typography.label-md}`     | 13px | 500    | Form labels and field headings           |
| `{typography.button-md}`    | 14px | 500    | Standard buttons                         |
| `{typography.button-sm}`    | 12px | 500    | Compact buttons and toolbar actions      |
| `{typography.table-header}` | 12px | 500    | Column headers, uppercase, tracked       |
| `{typography.caption-md}`   | 12px | 400    | Helper text, badges, timestamps          |
| `{typography.utility-xs}`   | 11px | 400    | Fine print and secondary metadata        |

### Principles

Use Jost only for display moments: page titles, section titles, dialog titles, and large numbers. Everything else uses Inter. Table headers are uppercase and tracked; table cells are sentence case. Do not use display type inside table cells, form labels, or buttons.

Numbers in stat cards and tables use tabular figures where alignment matters.

## Layout

### Spacing system

- Base unit: 4px.
- Tokens: `{spacing.xxs}` 2px, `{spacing.xs}` 4px, `{spacing.sm}` 8px, `{spacing.md}` 12px, `{spacing.lg}` 16px, `{spacing.xl}` 24px, `{spacing.xxl}` 32px.
- Section rhythm: `{spacing.section-mobile}` 24px, `{spacing.section-tablet}` 32px, `{spacing.section}` 64px.
- Page padding: 24px on mobile, 32px on tablet, 40px on desktop.
- Card and panel padding: 20–24px.
- Table cell padding: 12–16px horizontal, 12px vertical.
- Form field gaps: 16px between fields, 8px between label and input.

### Grid and container

- The shell is a fixed sidebar plus a fluid main column.
- Main content max width is fluid; dashboards use a 4-column stat grid on desktop, 2-column on tablet, and 1-column on mobile.
- Tables and detail panels take the full main width.
- Side-by-side detail columns collapse to a single column below 1024px.

### Whitespace

Density is intentional. Use whitespace to separate groups, not to create large decorative gaps. Prefer hairline dividers and section labels over large empty bands. A page should fit its primary task in one viewport where possible.

## Elevation and depth

| Level               | Treatment                            | Use                                  |
| ------------------- | ------------------------------------ | ------------------------------------ |
| 0 — Flat            | No shadow, no border                 | Page background and grouped sections |
| 1 — Hairline        | 1px solid `{colors.hairline}`        | Tables, cards, inputs, dialogs       |
| 2 — Strong hairline | 1px solid `{colors.hairline-strong}` | Group separators and sticky headers  |

There are no shadows, glows, or blurred overlays. Dialogs and drawers separate from the page with a 40% ink overlay and a hairline border.

## Shapes

### Radius scale

| Token            | Value  | Use                                                                    |
| ---------------- | ------ | ---------------------------------------------------------------------- |
| `{rounded.none}` | 0px    | Tables, cards, stat panels, media, image containers, skeletons, toasts |
| `{rounded.sm}`   | 6px    | Dropdown items, menu rows, small list rows                             |
| `{rounded.md}`   | 12px   | Inputs, selects, textareas, sidebar navigation rows                    |
| `{rounded.lg}`   | 16px   | Dialogs and upload surfaces on tablet and desktop                      |
| `{rounded.full}` | 9999px | Buttons, badges, chips, avatars, icon controls                         |

Tables and cards are square. Do not add a radius to a table container, stat card, or image well. Dialogs are square on mobile and 16px on tablet and desktop.

### Media geometry

- Product thumbnails are square and unrounded inside table rows.
- Image upload previews are square with a hairline border.
- Cropping surfaces are square.
- User avatars are circular.
- Charts sit on square panels; gridlines use hairline-soft.

## Components

### Buttons

**Primary** — `{component.button-primary}`

- Ink background, white text, `{typography.button-md}`, 8px 24px padding, 40px height, `{rounded.full}`.
- Used for Save, Create, Publish, Update status, and Refund.
- Hover: ink at 90%. Focus: 1px ink ring. Disabled: 50% opacity.

**Secondary** — `{component.button-secondary}`

- Soft-cloud background, ink text, full pill. Used for Cancel and non-destructive alternatives.

**Outline** — `{component.button-outline}`

- Canvas background, 1px hairline, ink text, full pill. Used for toolbar actions and filters.

**Icon button**

- 40px circle with a 44px hit area. Used for row actions, close, menu, and table controls.
- Every icon-only control needs an `aria-label`.

Buttons may carry a single meaningful icon when it improves recognition, but do not put decorative icons in text buttons. Destructive actions use the sale-filled variant only after confirmation.

### Forms

**Input** — `{component.input}`

- Canvas background, 1px hairline, 12px radius, 8px 12px padding, 36px height.
- Focus: 1px ink border and 1px ink ring. No colored glow.
- Error: sale border and sale helper text below the field, linked with `aria-describedby`.
- Disabled: 50% opacity with a not-allowed cursor.

**Labels and help**

- Labels sit above fields in `{typography.label-md}` ink. Required fields use an ink asterisk or the word “required”; do not rely on color alone.
- Helper text uses `{typography.caption-md}` mute.
- Placeholder text is supplementary; every field still needs a label.

**Selects and textareas**

- Selects use the same 36px height, 12px radius, and 1px hairline as inputs.
- Textareas use 12px radius with a 20px minimum height and 8px 12px padding.
- Long forms group related fields under a `{typography.heading-md}` section title with a hairline divider.

### Data tables

- Container: square, 1px hairline, canvas background, horizontal overflow on small screens.
- Header: canvas background, 1px bottom hairline, `{typography.table-header}` mute, uppercase.
- Rows: 1px `{colors.hairline}` dividers, no vertical rules.
- Row hover: soft-cloud. Selected row: soft-cloud with an ink left bar if bulk actions are available.
- Cells: `{typography.body-md}`; numeric and currency values align right and use tabular figures.
- Empty state sits inside the table body with a centered message and one primary action.
- Pagination sits below the table, right-aligned on desktop.
- Row actions are icon buttons or a dropdown menu, not a crowded row of text links.

### Cards and panels

- Square, canvas background, 1px hairline, 20–24px padding, no shadow.
- Title `{typography.heading-md}`; supporting text `{typography.caption-md}` mute.
- Use cards for detail groups and stat summaries, not for every field.
- Do not nest cards inside cards. Use hairline-separated sections inside a card instead.

### Dialogs and drawers

**Dialog** — `{component.dialog}`

- Overlay: ink at 40% opacity, no blur.
- Panel: canvas, 16px radius at tablet and desktop, square and full-screen on mobile, 1px hairline, 24px padding.
- Title `{typography.display-md}`; body `{typography.body-md}`; footer actions right-aligned.
- Focus moves into the dialog on open, is trapped while open, and returns to the trigger on close.
- Destructive dialogs require a title, consequence text, Cancel, and a sale-filled Confirm action.

**Drawer**

- Slides from the right, full height, canvas background, 1px left hairline.
- Used for filters, quick edits, and mobile navigation.
- Same focus behavior as a dialog.

### Status badges

- Full pill, soft-cloud background, semantic text, `{typography.caption-md}`.
- Success: success text. Sale: sale text. Warning: warning text. Info: info text. Neutral: mute text.
- Never use a solid semantic fill. Never use color alone; include a label.

### Stat cards

- Square, canvas, 1px hairline, 20px padding.
- Label above in `{typography.caption-md}` mute; value below in `{typography.stat-value}` ink.
- Optional delta uses success or sale text with an arrow glyph and a sign.
- Icon sits in a soft-cloud square tile with an ink glyph.

### Sidebar and top bar

**Sidebar**

- Canvas background, 1px right hairline, fixed on desktop.
- Nav rows use `{component.sidebar-item}` with a 12px radius, 8px padding, 14px Inter text.
- Hover: soft-cloud. Active: soft-cloud with a 2px ink left bar and 600 weight.
- Collapses to a drawer below 1024px. Icon-only collapse keeps 40px targets and tooltips.

**Top bar**

- Canvas background, 1px bottom hairline, 56px height.
- Breadcrumbs in `{typography.caption-md}` mute, separated by slashes.
- Account menu and theme control sit on the right.
- Mobile shows the sidebar trigger, page title, and account menu; hide breadcrumbs when space is tight.

### Feedback and states

- Toasts: square canvas panel, 1px hairline, no shadow; semantic left border or icon. Bottom-right on desktop, bottom-center on mobile.
- Loading: soft-cloud skeletons with `animate-pulse`. Use spinners only for short inline actions.
- Empty: centered mute icon, `{typography.heading-md}` title, `{typography.body-md}` mute body, one primary pill.
- Error: sale icon and message, ink retry pill, and a secondary support link if available.

### Charts

- Monochrome series with sale and success accents only.
- Gridlines use `{colors.hairline}`. Axis labels use `{typography.caption-md}` mute.
- Tooltips use canvas, 1px hairline, 12px radius, no shadow.
- Always show units and a legend when more than one series is present.

## Do's and don'ts

### Do

- Use square containers for tables, cards, media, and stats.
- Use pills for buttons, badges, and chips only.
- Keep table headers uppercase and tracked; keep cell text sentence case.
- Use semantic color for status and feedback, not decoration.
- Align numeric values right and use tabular figures.
- Keep forms labeled, keyboard accessible, and explicit about errors.
- Use 40px controls and 44px hit areas for touch-capable layouts.

### Don't

- Don't add shadows, gradients, glows, or blurred overlays.
- Don't round table containers, cards, stat panels, or image wells.
- Don't fill status badges with solid semantic colors.
- Don't put decorative icons inside text buttons.
- Don't use display type for table cells, labels, or body copy.
- Don't hide labels behind placeholders.
- Don't create nested cards or decorative empty space.

## Responsive behavior

| Name         | Width       | Key changes                                                                   |
| ------------ | ----------- | ----------------------------------------------------------------------------- |
| Mobile       | < 640px     | Single-column stats, full-screen dialogs, horizontal table scroll, drawer nav |
| Small tablet | 640–767px   | 2-column stats, stacked detail panels, drawer nav                             |
| Tablet       | 768–1023px  | 2-column stats, visible secondary columns, drawer nav below 1024px            |
| Desktop      | 1024–1399px | Fixed sidebar, 4-column stats, full tables                                    |
| Wide         | 1400px+     | Main content grows; tables keep comfortable column widths                     |

Collapsing rules:

- Sidebar becomes a drawer below 1024px.
- Stat grids step 4 → 2 → 1.
- Detail columns stack below 1024px.
- Tables scroll horizontally instead of hiding columns; keep the primary identifier column sticky when possible.
- Dialogs become full-screen sheets on mobile.
- Toolbars wrap actions and move secondary actions into a menu.

## Iteration guide

1. Start from the page's primary task: list, inspect, edit, or act.
2. Use an existing table, card, form, dialog, or status pattern before adding a new one.
3. Keep containers square and controls on the 0/6/12/16/full radius scale.
4. Use Jost for display and Inter for everything operational.
5. Check the empty, loading, error, and permission-denied states.
6. Verify keyboard order, focus return, labels, error associations, and table scrolling.
7. Re-check the token and radius tables in this document against `src/app/globals.css` after editing tokens or component references.

## Known gaps

- This document covers the admin shell and shared patterns. Individual feature pages may add composition rules but should not add new visual primitives.
- Email templates are a separate inline-styled surface and are not documented here.
- Dark mode tokens exist in `admin/src/app/globals.css`, but the default product direction is light mode.
- Chart specifications cover color and framing; chart-type selection is left to the feature.

## Implementation notes

- Tokens live in `admin/src/app/globals.css`. The admin radius scale is `--radius-sm: 0.375rem`, `--radius-md: 0.75rem`, `--radius-lg: 1rem`; `rounded-full` is used directly for pills.
- `Card` and table containers use `rounded-none`. Do not wrap them in a rounded parent.
- `Input`, `Select`, and `Textarea` use `rounded-md` (12px) and `h-9` (36px). Buttons use `rounded-full` and `h-10` (40px).
- `Dialog` uses `sm:rounded-lg` (16px) and is square below the `sm` breakpoint.
- `DropdownMenu` items use `rounded-sm` (6px); sidebar navigation rows use `rounded-md` (12px).
- Status badges use `Badge` with `rounded-full`; keep the fill neutral and change only the text color.
- Admin pages are server components where possible; interactive dialogs and forms are client components. Keep data fetching in server components and mutations in small client actions.
