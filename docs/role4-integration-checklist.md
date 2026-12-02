# Role 4 — Buyer and Partner integration patch

This patch is based on the supplied `webapp-secondserve (3).zip` after the Hapag rebrand. It contains only changed and new files, with paths relative to the project root. It does not change the backend, dependencies, `.env`, or other team members' seller/admin implementations.

## Implemented in source

- Account navigation: short-lived same-user UI cache (60 seconds), followed by server role/account revalidation on every page. The server remains responsible for authorization. A fresh login seeds the cache; logout and failed verification clear it.
- Forgot password and reset password: Supabase email recovery, matching password confirmation (8+ characters), and return to sign in. Requires Supabase configuration below.
- Session warning: 25 minutes of inactivity prompts the user to remain signed in; 30 minutes triggers sign-out. This is a frontend idle timer, not a change to the backend's token policy.
- Shop: live marketplace listings, public product images, actual stock, original and discounted prices, expiry, pickup/delivery, sorting, search, category, price, discount and expiry filters. Personalized recommendations and saved preferences use `/me/recommendations` and `/me/preferences`.
- Listing detail: static `/buyer/detail?id=<listing UUID>` so real listings work in Astro static deployment. Legacy sample-only detail paths return to the shop.
- Wishlist and compare: server-backed saved items, compare two or three products.
- Cart: quantity edits, removal, subtotal and savings, per-account browser persistence. The supplied backend has no dedicated cart CRUD endpoint; checkout sends the whole cart to `/orders/checkout`, which rechecks available stock and reserves the lines atomically.
- Checkout: common pickup or delivery option, delivery address, per-order fee estimate, simulated payment (cash/GCash/card); no real payment details collected.
- Pending orders: real status, pickup code, delivery address/status, cancellation and receipts. Seller confirms collection using the pickup code; buyers cannot falsely mark a reservation collected.
- History: completed/cancelled orders, authenticated printable HTML receipts and review submission. The backend prevents duplicate reviews. The local reviewed-order marker is a display hint, not the source of truth.
- Buyer and Partner notifications: live notifications, mark read and mark all read.
- Partner: existing buy/claim and profile integration retained; My Orders includes received, awaiting receipt, cancelled and distribution-history filters.
- Live stock: WebSocket subscriptions for Buyer Shop/detail and Partner Surplus Board. Server validation is still authoritative at checkout.
- Search history: last 10 unique searches stored per account on this browser.
- Offline: production service worker caches public static assets; offline fallback displays only the last cached public marketplace listing summary and basic help. It deliberately does not cache private orders, notifications, auth tokens or permit offline purchases. Full offline access to protected screens is not implemented.
- Form behavior: validation, loading/empty/error feedback and disabled submission buttons for the changed flows.

Buyer pages were adapted from static sample-data templates to shared live rendering using the existing Hapag layout and styles; some visual arrangements differ from the original mock screens. Sample sidebar counts for Buyer and Partner were removed rather than displaying fabricated counts.

## Apply

1. Stop the dev server (`Ctrl+C`). Verify `git status` is clean on the current `dev` branch.
2. Create a branch: `git switch -c feat/buyer-flow-completion`.
3. Extract this patch **into the existing project root**, preserving the `src`, `public`, and `docs` folders; overwrite files when prompted. Do not delete the existing project or `.env`.
4. Run `npm run check`, then `npm run build`, then `npm run dev`.
5. Review `git status` and `git diff` before committing.

## Required environment setup / live testing

- Keep the existing `.env` values for `PUBLIC_API_BASE_URL`, `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`. The API must be reachable, accept frontend CORS origin, and use the same Supabase project.
- In Supabase Authentication > URL Configuration, allow the actual recovery redirect URLs (e.g. `http://localhost:4321/reset-password` plus the deployed HTTPS site's `/reset-password`). Confirm email delivery and recovery email template configuration with the project lead.
- Sign in as an active buyer and navigate tabs; verify first page, same-user cache, account switch, logout, pending/banned user and wrong-role redirects.
- Request a reset email using a test account; open the link, verify mismatched passwords fail, set a new password, sign in again. Verify expired links fail.
- Browse real seller listings; test search/filter/sort/recent searches, save/remove/compare, detail, cart quantity and removal, expired and out-of-stock items.
- Test pickup, delivery, fees, simulated payment and stock conflict using actual backend data. Confirm no duplicate reservations and cart cleared on successful checkout. Check pickup code, seller completion, delivery progression, cancellation, receipt and review.
- As an approved partner, test buy/claim, receipt/distribution and history filters. Test live notification read actions on both roles.
- Use two browser sessions to verify stock changes after a reservation. Verify idle warning and automatic sign-out.
- Offline testing: run `npm run build` then `npm run preview`; visit Shop online before disconnecting. The public fallback should show the last snapshot with a timestamp; private writes must not work offline.

## Verification performed in the patch environment

- TypeScript `tsc --noEmit` on source plus extracted edited Astro scripts: passed.
- Astro compiler parsing/transformation of edited templates: passed.
- Service worker JavaScript syntax: passed.
- Full Astro build/check and live browser/backend tests were not completed: the supplied `node_modules` contains Windows-specific native Rollup/esbuild dependencies; the Linux versions could not be fetched in this environment. No claim is made that every feature works end-to-end or that every requirement of the whole team is complete.
