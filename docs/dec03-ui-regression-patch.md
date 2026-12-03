# December 3 — UI and regression patch

Apply over the December 3 project snapshot (`webapp-secondserve (4)(1).zip`). This patch is additive/replacement files only; no deletions or database migration are required. Keep the current `.env`, dependencies and Git history.

## Buyer
- Shop uses compact, responsive product cards and a clearly labeled wishlist heart; the product image and Details action open the existing dedicated product-detail route. The selected-listing rail and one-click cart additions were removed. The detail page provides photo, price, description, quantity, total, reviews, Back to shop and View cart actions. Adding to cart or changing wishlist state shows visible feedback.
- Cart cards use real product photos and line totals. Checkout back links and destructive buttons are compact. Order history includes thumbnails and accessible five-star radio ratings.
- Clear filters resets all custom validity and the optional expiry-time selectors. Philippine date/time conversion is retained. Duplicate marketplace validation was removed. Withdrawn/sold-out stock events remove corresponding Shop cards.
- Orders API now returns `reviewed` for `/orders/mine` and order details, using existing review records; browser local storage no longer determines whether a review was submitted. An older backend may still show a review form until the new backend is deployed; duplicate review conflicts are handled visibly.

## Seller
- Upload/replace-photo control uses the existing image when editing and previews replacements; not selecting a replacement preserves the existing image. File size/type validation remains.
- Expiry filtering and fulfillment controls are compact accessible toggles. Expiry uses separate hour/minute/AM-PM selects with Philippine time. Exact expiry time remains important for near-expiry listings.
- Revenue display is newest first with labeled amounts, items sold and a relative-revenue bar explanation.
- Marketplace prices enforce the documented 15–90% discount on both create and edit. The frontend uses the documented defaults; the backend uses its configured discount settings. Existing out-of-range listings must be corrected to edit them. A ₱120 listing must be priced at ₱12 or higher to comply with the 90% maximum. Partner offers use positive discounted prices; free donations remain ₱0. The backend sets marketplace channel before eligibility checking and treats a missing channel as marketplace, closing the pre-flush validation gap. Existing records are not silently changed.
- Receipts use Hapag branding and Philippine time (PHT). Both fixes require the backend deployment.

## Authentication, Partner, shared UI
- Account-check loader has a delayed visual reveal and the same-user/role UI cache is extended to five minutes. Every navigation still performs authoritative role/account verification; protected API calls still enforce permissions. Slow checks can still show the loader. Cross-account tabs still share Supabase sessions; use separate browser profiles for simultaneous role testing.
- Suspended/access-denied accounts have a dedicated centered card and Back to login action, which attempts local sign-out. Registration confirmation no longer contains the redundant Forgot Password link; the link remains on login and the reset-password screen already exists. Added recovery-link loading feedback. Buyer automatic activation is intentional; Sellers and Partners remain pending until admin approval.
- Partner counts use singular/plural grammar and thumbnails have consistent rounded containers. Service worker public cache version bumped; no private data cached by it.
- Remaining demo-store import is FAQ content, intentionally static; no new fictional listings, users or orders.

## Verification performed
- Direct Astro checker: 94 files, 0 errors, warnings or hints.
- TypeScript noEmit: exit 0.
- Node frontend utility tests: 5 passed (includes marketplace discount boundaries and donation/partner price rules).
- Python eligibility, preferences, images, security, and latest regression tests: 22 passed (FastAPI deprecation warnings only). New tests exercise unflushed marketplace channel, discount limits, donation/partner rules and receipt branding/time/escaping. Python compilation passed.
- Added database integration assertions for review persistence, but did not run the database suite: asyncpg/slowapi and a disposable Postgres test database are not available here. Do not point database tests at production; they drop and recreate tables.
- Astro production build blocked in the Linux environment by the supplied Windows-only Rollup binary. Run `npm run check` and `npm run build` on your Windows machine. No production accounts or live database were modified. Browser layout and real transactions must still be retested.

## Retest order
1. Login/role navigation; banned account access and Back to login; registration and password recovery (Supabase redirect allowlist must include deployed callback paths).
2. Seller: create listing at exactly 90%, attempt 92%, edit and replace image, edit without replacement, check toggle and expiry controls. Existing 92% listings need a compliant price before editing. Test donation and paid partner offer again.
3. Buyer: Shop cards, wishlist/save/unsave, product details, quantity and cart feedback, cart totals/checkout, pickup, receipt, star review and review status after reload. Review should appear on Seller side.
4. Partner: claim and distribute, paid order, delivery and thumbnails; Admin decline/moderation. Test mobile widths, both themes, live stock and offline behavior.
5. Commit and deploy frontend AND backend (Render API) from the agreed branch. No migration is required for the added response field. Confirm deployed backend before testing the 90% cap, receipts, and persistent review status.
