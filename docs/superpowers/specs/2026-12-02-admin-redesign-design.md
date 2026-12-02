# Admin Redesign — Design Spec

Date: 2026-12-02
Status: Approved
Scope: Full end-to-end admin (login through logout)

## Goal

Redesign the BCT Labs admin as a modern application while keeping the BCT Labs
brand. Preserve every existing route, server action, Prisma query, permission
check, and translation key contract. This is a presentation and information
architecture change, not a data-model change.

## Non-goals

- No new runtime dependencies (no Tailwind, shadcn, chart library).
- No changes to authentication, session, permissions, or business rules.
- No changes to the public marketing site beyond the shared favicon fix already
  shipped.

## Brand and design tokens

| Token | Value | Use |
| --- | --- | --- |
| `--a-primary` | `#5e0075` | Brand, primary actions |
| `--a-primary-600` | `#7a1fa2` | Hover / gradients |
| `--a-primary-50` | `#f4e9f8` | Active nav, soft fills |
| `--a-accent` | `#f26522` | Highlights, brand mark |
| `--a-accent-50` | `#fff1e9` | Accent fills |
| `--a-canvas` | `#f6f5fa` | App background |
| `--a-surface` | `#ffffff` | Cards, sidebar, topbar |
| `--a-text` | `#1f2430` | Primary text |
| `--a-muted` | `#6b7280` | Secondary text |
| `--a-border` | `#e8e6ef` | Borders and dividers |
| `--a-success` | `#2e9e5b` | Success |
| `--a-warning` | `#d89a2b` | Warning |
| `--a-danger` | `#d64545` | Danger |
| `--a-radius` | `14px` | Cards |
| `--a-radius-sm` | `10px` | Inputs, buttons |
| `--a-shadow` | soft 2-level shadow | Cards, dropdowns |

Typography: Poppins (already loaded), 14px base, headings 24/18/15, normal case.
The legacy global `text-transform: uppercase` is disabled inside the admin.

## Layout

- Desktop: 260px light sidebar + 64px sticky topbar + fluid content with 24px
  gutters.
- Mobile: sidebar becomes an off-canvas drawer with a backdrop; topbar keeps a
  hamburger, notifications, and the user menu.
- Sidebar groups: Workspace, Content, People, System. Active item is a purple
  pill with a left indicator. The decorative menu search becomes a working
  client-side filter.
- Topbar: breadcrumb/page title, notification bell, user menu (profile, change
  password, language, sign out).

## Page templates

- List: title, subtitle, primary action, search/filters, responsive table
  (cards under 768px), status pills, row action menu, empty state, pagination.
- Form: two-column card with fields plus a side panel for image/status/meta and
  a sticky Cancel/Save bar.
- Detail: summary header, meta grid, related content.
- Dashboard: KPI stat cards from live Prisma counts, recent activity, recent
  content, quick actions.

## Login

Split-screen: left brand panel (purple gradient, emblem, value proposition) and
right form card. Correct logo, labelled fields, inline validation, remember-me,
and a proper footer. Shared with register/reset through `AuthShell`.

## Implementation strategy

Add `public/assets/css/admin-ui.css` loaded after all legacy CSS. It maps the
tokens onto the existing Bootstrap/Stisla class names so every admin page
inherits the new look immediately. Add shared React primitives for new markup,
then restyle pages in batches with targeted title/i18n and UX fixes.

## Delivery batches (each committed and pushed)

1. Foundation: tokens, shell, login, dashboard.
2. Content: categories, subcategories, blog categories, events/news/
   achievements/products, slider, dashboard images.
3. People: members list/create/edit/show, profile.
4. System: settings, languages/translations, countries/cities/states,
   activity logs.
5. Support, careers, consult, chat; full E2E and visual verification.

## Testing

- Per batch: ESLint on changed files, relevant Playwright specs, and
  screenshot spot checks.
- Final: full `npx playwright test --workers=2` (baseline 197 passing) and
  `npm run build` where feasible.

## Risks

- Legacy pages carry inline `<style>` and Bootstrap classes; overrides must be
  specific enough to win but prefixed where new markup is introduced.
- E2E selectors depend on `.hover-effect-users`, button names, `input[name]`,
  and flash cookies. These are preserved.
- Vendored asset caching: new CSS is loaded from a versioned path.
