---
version: alpha
name: ez-shop-storefront-design-system
description: |
  A photography-first storefront system for everyday apparel and footwear. Large condensed uppercase display type sits over editorial imagery, while navigation, filters, cards, and forms stay neutral and monochrome. The interface uses a white canvas, a single soft-gray surface, 1px hairlines, flat cards, and pill-shaped controls. Color is reserved for product photography, sale pricing, and semantic feedback — never decorative chrome.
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
  display-campaign:
    fontFamily: "Barlow Condensed"
    fontSize: 96px
    fontWeight: 900
    lineHeight: 0.9
    letterSpacing: 0
  display-section:
    fontFamily: "Barlow Condensed"
    fontSize: 48px
    fontWeight: 900
    lineHeight: 0.95
    letterSpacing: 0
  display-card:
    fontFamily: "Barlow Condensed"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: 0
  heading-xl:
    fontFamily: "Barlow Condensed"
    fontSize: 30px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: 0
  heading-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0
  heading-md:
    fontFamily: "Outfit"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0
  body-md:
    fontFamily: "Outfit"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  body-strong:
    fontFamily: "Outfit"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0
  button-md:
    fontFamily: "Outfit"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "0.05em"
  button-sm:
    fontFamily: "Outfit"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "0.05em"
  link-md:
    fontFamily: "Outfit"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0
  caption-md:
    fontFamily: "Outfit"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  caption-sm:
    fontFamily: "Outfit"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0
  eyebrow:
    fontFamily: "Outfit"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "0.1em"
  utility-xs:
    fontFamily: "Outfit"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
rounded:
  none: 0px
  sm: 18px
  md: 24px
  lg: 30px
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
    padding: 12px 32px
    height: 44px
  button-primary-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
  button-outline:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: 12px 32px
    height: 44px
  button-icon:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: 36px
  input-pill:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.full}"
    padding: 16px
    height: 52px
  search-pill:
    backgroundColor: "{colors.soft-cloud}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.full}"
    padding: 10px 16px
    height: 40px
  filter-chip:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.caption-sm}"
    rounded: "{rounded.full}"
    padding: 8px 16px
    height: 40px
  filter-chip-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-primary}"
    typography: "{typography.caption-sm}"
    rounded: "{rounded.full}"
    padding: 8px 16px
    height: 40px
  product-card:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.display-card}"
    rounded: "{rounded.md}"
    padding: 0px
  product-card-image:
    backgroundColor: "{colors.soft-cloud}"
    rounded: "{rounded.none}"
  category-tile:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-primary}"
    typography: "{typography.display-card}"
    rounded: "{rounded.md}"
  promo-tile:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-primary}"
    typography: "{typography.display-section}"
    rounded: "{rounded.lg}"
  badge-promo:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.caption-sm}"
    rounded: "{rounded.full}"
    padding: 4px 10px
  badge-sale-text:
    textColor: "{colors.sale}"
    typography: "{typography.body-strong}"
  swatch-dot:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.full}"
    size: 12px
  swatch-dot-active:
    backgroundColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: 28px
  header:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.none}"
    height: 64px
  footer:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.mute}"
    typography: "{typography.caption-md}"
    rounded: "{rounded.none}"
  toast:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
  dialog:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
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
  status-success:
    textColor: "{colors.success}"
    typography: "{typography.caption-sm}"
  status-warning:
    textColor: "{colors.warning}"
    typography: "{typography.caption-sm}"
  status-info:
    textColor: "{colors.info}"
    typography: "{typography.caption-sm}"
---

## Overview

EZ Shop is a storefront for everyday apparel, footwear, and accessories. The design is photography-first: product and campaign images carry the visual energy, while the interface around them stays quiet and mechanical. Display headlines are large, condensed, and uppercase; navigation, filters, prices, and forms use a neutral sans-serif at small sizes. The result reads like an editorial catalog rather than a software dashboard.

The system is intentionally narrow. It uses a white canvas, one soft-gray staging surface, 1px hairlines, flat cards, and pill controls. There are no decorative gradients, drop shadows, blurred glass panels, or colored chrome. Color appears only in photography, sale pricing, and semantic feedback such as success, warning, or error.

**Key characteristics:**

- Condensed uppercase display type at campaign scale, with a sharp drop to 12–16px interface type
- Monochrome chrome: ink `{colors.ink}`, canvas `{colors.canvas}`, and soft cloud `{colors.soft-cloud}` carry almost every surface
- Pill geometry for every action: CTAs, search fields, filter chips, and badges use `{rounded.full}`
- Product cards are flat, 24px containers with a square image stage and no image radius
- Section rhythm is 24px on mobile, 32px on tablet, and 64px on desktop
- Sale pricing is the only routine non-neutral color in retail chrome
- No decorative icons inside text buttons. Icons are reserved for icon-only controls or meaningful status

## Colors

### Core and accent

- **Ink** (`{colors.ink}` — `#111111`): The primary action color, headline color, body text, active chip fill, and selected swatch ring. It is the system's only accent color.
- **Canvas** (`{colors.canvas}` — `#ffffff`): The page background, card surface, inverse text color, and the base for outline controls.

### Surface

- **Soft Cloud** (`{colors.soft-cloud}` — `#f5f5f5`): Product image stages, secondary button surfaces, section bands, utility strips, and muted fills. It is the system's studio backdrop.
- **Hairline** (`{colors.hairline}` — `#e5e5e5`): Default 1px border for cards, inputs, dividers, and table rows.
- **Hairline Strong** (`{colors.hairline-strong}` — `#cacacb`): Slightly stronger border for outline controls and separated groups.

### Text

- **Ink** (`{colors.ink}`): Headlines, product names, prices, active navigation, and primary body copy.
- **Charcoal** (`{colors.charcoal}`): Body copy where ink feels too heavy.
- **Ash** (`{colors.ash}`): Low-emphasis text and secondary borders on light surfaces.
- **Mute** (`{colors.mute}`): Category labels, metadata, helper text, footer links, and inactive navigation.
- **Stone** (`{colors.stone}`): Disabled text and the lowest-emphasis metadata.

### Semantic

- **Sale** (`{colors.sale}` — `#d30005`): Discounted prices, strike-through savings, and destructive actions.
- **Success** (`{colors.success}` — `#007d48`): Order confirmations, in-stock indicators, completed steps, and positive feedback.
- **Warning** (`{colors.warning}` — `#db7706`): Pending states, stock warnings, and non-blocking alerts.
- **Info** (`{colors.info}` — `#1151ff`): Informational links, neutral notices, and tracking updates.

Semantic colors are used as text, border, or icon color. They are not used as large decorative fills.

## Typography

### Font families

- **Barlow Condensed** — display and headings. A condensed sans that carries the campaign, section, card, and price voice. Weights 700–900.
- **Outfit** — interface and body. Weights 400, 500, and 600. Used for navigation, buttons, labels, captions, and paragraphs.

Both are open-source Google Fonts. No licensed display face is required.

### Hierarchy

| Token                           | Size                          | Weight | Line height | Use                                        |
| ------------------------------- | ----------------------------- | ------ | ----------- | ------------------------------------------ |
| `{typography.display-campaign}` | 96px desktop (clamp 64-130px) | 900    | 0.9         | Home hero and campaign lockups, uppercase  |
| `{typography.display-section}`  | 48px desktop (clamp 36-60px)  | 900    | 0.95        | Section headings, uppercase                |
| `{typography.display-card}`     | 18px                          | 700    | 1.15        | Product card names                         |
| `{typography.heading-xl}`       | 30px                          | 800    | 1.1         | Product detail title, dialog headline      |
| `{typography.heading-lg}`       | 24px                          | 700    | 1.2         | Subsection and feature titles              |
| `{typography.heading-md}`       | 16px                          | 500    | 1.5         | Card titles and compact section labels     |
| `{typography.body-md}`          | 16px                          | 400    | 1.5         | Body copy, descriptions, search input      |
| `{typography.body-strong}`      | 16px                          | 500    | 1.5         | Product metadata, navigation, field values |
| `{typography.button-md}`        | 14px                          | 600    | 1.5         | Standard pill CTA, uppercase, tracked      |
| `{typography.button-sm}`        | 12px                          | 600    | 1.5         | Compact CTA and chips, uppercase, tracked  |
| `{typography.link-md}`          | 14px                          | 500    | 1.5         | Inline links, underlined                   |
| `{typography.caption-md}`       | 14px                          | 400    | 1.5         | Helper text, footer links, metadata        |
| `{typography.caption-sm}`       | 12px                          | 500    | 1.5         | Chips, badges, filter counts               |
| `{typography.eyebrow}`          | 12px                          | 600    | 1.5         | Section eyebrow, uppercase, wide tracking  |
| `{typography.utility-xs}`       | 11px                          | 400    | 1.5         | Fine print, legal, image captions          |

### Principles

The type system depends on contrast, not variety. A page has one display voice and one interface voice. Display sizes are large, tight, and uppercase; interface sizes are small, calm, and sentence case. Do not introduce a third family or a middle display tier. Do not use display type for body copy, filter labels, or buttons.

Letter-spacing is 0 for display type. Interface buttons use slight positive tracking because they are uppercase and small. Body copy stays at 0.

## Layout

### Spacing system

- Base unit: 4px, with an 8px rhythm for most layout decisions.
- Tokens: `{spacing.xxs}` 2px, `{spacing.xs}` 4px, `{spacing.sm}` 8px, `{spacing.md}` 12px, `{spacing.lg}` 16px, `{spacing.xl}` 24px, `{spacing.xxl}` 32px.
- Section rhythm: `{spacing.section-mobile}` 24px, `{spacing.section-tablet}` 32px, `{spacing.section}` 64px.
- Card grids use 12px gaps on mobile, 16px on tablet, and 24px on desktop.
- Product card content uses 16px padding. Product images use 24px internal padding inside the aspect-square stage.

### Grid and container

- Content max width: 1400px (`max-w-350` in Tailwind), centered.
- Page gutters: 24px on mobile, 40px on desktop.
- Product grids: 2-up mobile, 3-up tablet, 4-up desktop.
- Category grids: 2-up mobile, 3-up tablet and desktop.
- The home page stacks hero, categories, featured products, promo, best sellers, brand story, and newsletter sections with no decorative dividers between them.

### Whitespace

Whitespace separates groups; it does not decorate them. Sections use the responsive section rhythm. Cards and images sit close to their metadata so scanning stays fast. Avoid empty vertical bands larger than `{spacing.section}` unless the content is a deliberate full-bleed campaign.

## Elevation and depth

| Level               | Treatment                            | Use                                  |
| ------------------- | ------------------------------------ | ------------------------------------ |
| 0 — Flat            | No shadow, no border                 | Default for sections and backgrounds |
| 1 — Hairline        | 1px solid `{colors.hairline}`        | Cards, inputs, dividers, table rows  |
| 2 — Strong hairline | 1px solid `{colors.hairline-strong}` | Outline buttons, grouped controls    |

There is no drop-shadow elevation. Cards do not lift, float, or glow. Depth comes from photography, scrims, and the contrast between canvas and soft-cloud surfaces.

## Shapes

### Border radius scale

| Token            | Value  | Use                                                                    |
| ---------------- | ------ | ---------------------------------------------------------------------- |
| `{rounded.none}` | 0px    | Product images, table cells, full-bleed media                          |
| `{rounded.sm}`   | 18px   | Small image wells and compact containers                               |
| `{rounded.md}`   | 24px   | Product cards, category tiles, dialogs, toasts                         |
| `{rounded.lg}`   | 30px   | Campaign and promo tiles                                               |
| `{rounded.full}` | 9999px | All CTAs, inputs, search fields, chips, badges, swatches, icon buttons |

Do not create square buttons. The button vocabulary is pill or circular. Cards may use 24px or 30px depending on scale; product imagery inside a card stays square.

### Photography geometry

- Product cards: square 1:1 stage on `{colors.soft-cloud}` with 24px internal padding. Image radius is 0.
- Home hero: responsive editorial crop, image on the right on desktop and above the copy on mobile.
- Category tiles: 176–480px tall depending on breakpoint, full-bleed image with an ink scrim for text legibility.
- Promo banner: 340px mobile, 420px tablet and desktop, full-bleed image with bottom-left copy.
- PDP gallery: square main image with a thumbnail rail on desktop and a swipeable strip on mobile.

## Components

### Buttons

**Primary pill** — `{component.button-primary}`

- Ink background, white text, `{typography.button-md}`, 12px 32px padding, 44px minimum height, `{rounded.full}`.
- Used for one primary action per viewport: Shop Now, Add to Cart, Checkout, Continue, Place Order.
- Pressed state: `active:scale-[0.98]` and the same ink fill. No dramatic shrink, no color flash.
- Focus: 2px ink outline with 2px offset. Never remove the visible focus ring.
- No decorative icon inside a text button. If an icon is needed, use an icon-only control with an accessible label.

**Outline pill** — `{component.button-outline}`

- Canvas background, ink text, 1px `{colors.hairline-strong}` border, `{rounded.full}`.
- Used as the secondary action beside a primary pill, or as a standalone low-emphasis action.
- Hover changes border and text to ink; no background fill unless the action is selected.

**Ghost / text action**

- No container in the default state. Ink or mute text, underline only for inline links.
- Used for Cancel, View all, Clear filters, and disclosure toggles.

**Icon button** — `{component.button-icon}`

- 36px circle with a 44px hit area. Canvas or soft-cloud background, ink glyph.
- Used for search, cart, menu, wishlist, gallery paddles, close, and remove.
- Every icon-only button needs an `aria-label`.

### Inputs and forms

**Input pill** — `{component.input-pill}`

- Canvas background, 1px `{colors.hairline}`, `{rounded.full}`, 16px padding, 52px height.
- Focus: 2px `{colors.ink}` ring at 40% opacity, border changes to ink. No glow.
- Error: `{colors.sale}` border and text. Error text is linked with `aria-describedby`.
- Labels sit above fields in `{typography.caption-md}` ink. Placeholder text is never the only label.
- Use the correct `type` and `inputMode`; phone fields use `type="tel"` and `inputMode="numeric"`.

**Search**

- Header search is an icon button that opens a modal. The modal input is a full-width pill.
- Search results use compact product rows with name, price, and image. Empty and error states sit inside the modal.
- Search input uses `type="search"`, `autoComplete="off"`, and a visible clear control.

### Cards and containers

**Product card** — `{component.product-card}`

- Canvas background, 1px `{colors.hairline}`, 24px radius, no shadow, full height in the grid.
- Image stage: square, soft-cloud background, 24px padding, image radius 0.
- Content: 16px padding, product name `{typography.display-card}`, category in `{typography.caption-sm}` mute, price in `{typography.display-card}` ink.
- Sale price uses `{colors.sale}`; compare-at price uses mute with a strike-through.
- Rating row is pinned to the bottom of the card so cards align across a row.
- Wishlist control is a 32px circular icon button in the top-right of the image stage.
- Hover changes border color only. No lift, scale, or shadow.

**Category tile** — `{component.category-tile}`

- Full-bleed image, 24px radius, ink scrim, copy at bottom-left.
- Title uses container-relative sizing (`clamp(18px, 11cqw, 32px)`) so long labels fit narrow cards.
- A circular arrow affordance may appear on hover; the whole tile is the link.

**Promo tile** — `{component.promo-tile}`

- 30px radius, 340px mobile / 420px desktop minimum height, full-bleed image.
- Eyebrow, display headline, supporting line, and one primary or outline pill anchored bottom-left.

**Dialog and drawer**

- Overlay: ink at 40% opacity, no blur.
- Panel: canvas, 24px radius on desktop, full-screen sheet on mobile, 1px hairline, no shadow.
- Focus moves into the panel on open and returns to the trigger on close. Escape closes non-destructive panels.

**Toast**

- Canvas panel, 1px hairline, 24px radius, no shadow.
- Semantic icon only. Text stays ink; do not fill the toast with red or green.

### Navigation

**Header**

- Transparent over the home hero until scroll, then canvas with a 1px hairline bottom border.
- Left: wordmark and navigation. Center/right: search, account, wishlist, cart.
- Desktop nav uses `{typography.body-md}` mute with an ink hover and a 2px ink active underline.
- Mobile uses a hamburger drawer. The drawer is a canvas panel with full-width text rows and hairline dividers.
- No backdrop blur and no shadow at any scroll position.

**Footer**

- Canvas background with a 1px hairline top border.
- Five columns on desktop, two on mobile. Column headers are ink and 16px; links are mute and 14px.
- Social controls are icon-only circular buttons with labels.
- Bottom row uses `{typography.utility-xs}` mute for copyright and legal links.

### Commerce patterns

**Filters**

- Desktop filter rail uses hairline-separated groups with ink group labels.
- Filter chips are 40px pills; selected chips invert to ink with white text.
- Mobile filters open in a full-height drawer with a sticky Apply action.
- Price range inputs use labels and `aria-valuetext`; never rely on the slider alone.

**Swatches**

- 28px color circles with a 2px ink outer ring and 2px canvas gap when selected.
- No scale change and no colored glow. White and light colorways keep a hairline ring.

**PDP**

- Product title uses `{typography.heading-xl}`; price uses `{typography.heading-lg}`.
- Size and variant options are pill or square buttons with a 1px hairline. Selected options invert to ink.
- Add to Cart is the primary pill. Wishlist is an icon-only circular control.
- Trust and delivery notes use `{typography.caption-md}` mute with meaningful inline icons only.

**Cart and checkout**

- Line items use hairline dividers and soft-cloud thumbnails; no card shadows.
- Quantity steppers and remove controls are icon-only buttons with labels.
- Totals use mute labels and ink values. Discounts and free delivery use `{colors.success}` text.
- Primary CTA is the ink pill, full width on mobile. Secondary actions are outline pills.
- Step indicators use ink for the active step, hairline for upcoming steps, and success text for completed steps.

### Status and feedback

- Status pills use soft-cloud backgrounds with semantic text: success, sale, warning, info, or mute.
- Skeletons use soft-cloud blocks with `animate-pulse`. Prefer skeletons over spinners for page-level loading.
- Empty states use a centered ink or mute icon, a 16px heading, mute body copy, and one primary pill.
- Error states use a sale icon and message with an ink retry pill.
- Toasts sit bottom-right on desktop and bottom-center on mobile.

### Motion

- Motion is limited to color, opacity, and small transforms. The hero uses a 450ms rise with `cubic-bezier(0.22, 1, 0.36, 1)`.
- Hover image scale must not exceed 4%. Cards do not levitate.
- Buttons may press to 98% scale. Do not animate layout properties.
- Respect `prefers-reduced-motion: reduce` by disabling non-essential animation.

### Accessibility

- Interactive targets are at least 44×44px. Icon-only controls are 36–40px visually with an extended hit area.
- Every input has a visible label or an accessible name. Errors are linked with `aria-describedby`.
- Focus is always visible: 2px ink outline or ring, 2px offset.
- Decorative icons are `aria-hidden`. Meaningful icons have a label or adjacent text.
- Provide a skip link to main content. Use semantic headings in order.
- Do not rely on color alone for sale, success, or error states.

## Do's and don'ts

### Do

- Let photography carry the page. Keep chrome neutral.
- Use one primary ink pill per viewport and pair it with at most one outline pill.
- Stage product images on `{colors.soft-cloud}` with a square, unrounded image.
- Keep cards flat and aligned; pin ratings and prices so rows scan cleanly.
- Use `{colors.sale}` for price savings and destructive actions only.
- Keep section rhythm at 24px mobile, 32px tablet, and 64px desktop.
- Use sentence case for interface copy and uppercase only for display, eyebrows, and buttons.

### Don't

- Don't add gradients, glows, blur, or drop shadows to chrome.
- Don't use square buttons or mix button shapes. Pills and circles only.
- Don't put decorative icons inside text buttons.
- Don't use semantic colors as large background fills or decorative accents.
- Don't use display type for body copy, form labels, or filter rows.
- Don't shrink text below 12px for meaningful content.
- Don't hide focus outlines or rely on hover-only affordances.

## Responsive behavior

| Name         | Width       | Key changes                                                               |
| ------------ | ----------- | ------------------------------------------------------------------------- |
| Mobile       | < 640px     | 2-up product grid, stacked hero, full-screen dialogs, 24px section rhythm |
| Small tablet | 640–767px   | 2-up grids, larger type, 32px section rhythm                              |
| Tablet       | 768–1023px  | 3-up product grid, visible category grid, 32px section rhythm             |
| Desktop      | 1024–1399px | 4-up product grid, full header nav, 64px section rhythm                   |
| Wide         | 1400px+     | Content capped at 1400px with growing outer gutters                       |

Collapsing rules:

- Header navigation collapses into a drawer below 1024px. Search becomes an icon button.
- Product grids step 4 → 3 → 2. Category grids step 3 → 2.
- Filter rail becomes a drawer below 1024px.
- Campaign headlines scale with `clamp`; line-height stays tight.
- Tables in account and order views scroll horizontally rather than compressing columns.

## Iteration guide

1. Change one component at a time and verify its token references resolve.
2. Reuse existing tokens before adding a new color, radius, or type size.
3. Keep the display voice for display moments only; default body copy to `{typography.body-md}`.
4. Check the mobile layout first, then tablet, then desktop.
5. Verify keyboard focus, labels, error associations, and reduced-motion behavior for every interactive change.
6. Re-check the token and radius tables in this document against `src/index.css` after editing tokens or component references.
7. When a new pattern is needed, ask whether it can be built from the existing pill, flat card, hairline, and photography vocabulary.

## Known gaps

- This document covers the storefront. Admin-specific density and control sizes are documented in `admin/DESIGN.md`.
- Email templates use a separate inline-styled layout and are not part of this token file.
- Dark mode is not a storefront feature; the storefront ships light mode only.

## Implementation notes

- Tokens live in `client/src/index.css`. Tailwind aliases map semantic utilities such as `bg-card`, `border-brand-border`, `text-muted-foreground`, and `bg-brand-surface-raised` to the palette above.
- `--brand-orange` is intentionally aliased to ink. The name is legacy; the value is monochrome.
- Radii are mapped so `rounded-2xl` and `rounded-xl` resolve to 24px, and `rounded-3xl` resolves to 30px. Use semantic intent, not the utility number, when choosing a radius.
- `FormInput` and `FormSelect` use pills; `FormTextarea` uses 24px corners because multiline fields read better without a full pill.
- Product cards use `h-full` and `flex-col` so cards in a grid share height. The rating row uses `mt-auto` to stay pinned to the bottom.
- Category titles use container queries so long labels scale inside narrow cards instead of clipping.
- The mobile section rhythm is deliberately tighter than the desktop rhythm; do not reintroduce 96px vertical padding.
