# Client UI / navigation refresh (candidate)

Scope: TOVARIX Client workspace only. Isolated source from acd6908; CONTROL, API, tariff calculations, checkout, account roles, pending sales, auth and migrations are not changed. Decorative backgrounds use original CSS radial/linear compositions: no images, network dependencies, full-screen filters, or extra animation. The selected five palettes and separate light/dark tokens stay intact.

## New client features

- **Recent sections** in the navigation drawer. Up to four section IDs, ordered by use, scoped to the existing operator/business/store preference key. Only sections with `access === 'open'` are rendered and all clicks go through existing navigation. Overview is not recorded; old inaccessible entries stay hidden. Clear history removes its device preference. Storage errors do not prevent use. No records, search text, price or personal details are stored in history.
- **My plan / All tools** in the features hub. This is a visual filter using the existing plan/permission access result, not an entitlement change or provider-availability claim. Hidden entries stay hidden; locked entries are visible in All tools, omitted in My plan, including favorites. Search and category context survive filter changes.

- **Warehouse first** (bonus for phone use): the mobile drawer has an opt-in, device-local operator preference. The product slot in bottom navigation becomes direct Inventory when allowed, and the drawer shows Inventory, Products, Purchases and Suppliers shortcuts only if their existing access result is open. Standard mode is the default; the preference never navigates automatically or modifies a sale/cart, API, data or role. Full categories and tools remain below the shortcuts, including existing plan explanations. Desktop/POS navigation is unchanged and the phone-only toggle is hidden at desktop widths.

All copy is in Uzbek, Russian and English. Existing feature labels, navigation and settings remain.

## Visual and accessibility changes

- Reproduced clipped section title at 320 CSS px, synthetic English title “Customer debts and repayments”: clientWidth 91, scrollWidth 227. At ≤360 px put actions in the first row and the full title below, otherwise allow text wrapping. Existing labels remain in accessible names; English bottom-nav orphan wraps shortened to Home and Sales; names are Home (Overview) and Sales (Checkout), so visible text is included at the beginning of each accessible name.
- Drawer and desktop nav gain restrained accent depth, scan-friendly rows and a scrollable recent section; form contours mix muted and border colors. Computed solid contour/card contrast ranges 3.98–7.37 across ten palette/theme combinations (sRGB).
- Cards remain opaque on a static tone-on-tone canvas. Hero white overlay capped at 8%, keeping white/action contrast ≥4.87 for five action colors and charcoal dark action. Meaningful status colors preserved. No new animation, expensive texture or POS total delay. Reduced-transparency and forced-color fallbacks, and print excluded.
- Feature card pin target is a separate 44px grid cell instead of a positioned overlay. Hub plan filter buttons are 44px minimum; no hidden/plan permission changes.

## Verification

Unit RED (three missing navigation helpers) → GREEN (3/3); navigation contracts plus theme contrast contracts 18/18 (including footer Label-in-Name and optional phone mode). Browser RED captured in synthetic fixture: actual clipped header (91/227), missing recent section, missing plan filter. Baseline screenshots:
- `docs/screenshots/night-client/baseline-header-320.png`
- `docs/screenshots/night-client/baseline-drawer-320.png`
- `docs/screenshots/night-client/baseline-hub-320.png`

Integrated browser GREEN is delegated to the release integrator due parallel Chromium contention. Run:
```sh
TOVARIX_CHROMIUM=/tmp/chromium TVX_NAV_SHOTS=docs/screenshots/night-client node --test tests/integration/client-navigation-night.mjs
```
Fixture bundles actual AppNavigation/FeatureHub against an in-memory access policy, blocks outside loopback, and tests scope, revocation, clear, reload, search and labels. No live calls. Also run the repository's client-theme-sync, client-palette and mobile-ledger regressions at 320–1440, theme variants, and large text. Physical Android and authenticated deployment remain unverified. Do not deploy this candidate by itself.
