# Hapag — Live-data integration and testing patch

## Scope and baseline

This patch is relative to the uploaded `webapp-secondserve (2)(2).zip`. It contains only modified and new files, with repository-relative paths. No `.env`, credentials, Git metadata, dependencies, generated build files, or database records are included. It does not modify the backend, seed a production database, or deploy anything.

## Changes

### Live data

- Removed sample marketplace/account records from `src/data/store.ts`; the static FAQ remains, with updated guidance. Removed the API client's seed-data fallback. Missing API configuration and failed requests now produce errors instead of fictional data.
- Replaced Seller and Admin demo screens with `RoleLive.astro` and `role-live.ts`, using the actual backend wire shapes. Pending Approvals retains its existing functional integration.
- Seller: live overview, expiring-soon filter, listing creation and editing, images, sold/withdraw/reactivate/delete, partner offer/donation, reservations, pickup-code confirmation, delivery status, receipts, sales analytics, reviews, notifications, and shop profile.
- Admin: live registered users/search/role filters, ban/unban, decision history, listing moderation (flag/unflag/remove), recent activity, notifications.
- Buyer and Partner: real product photos instead of stock-photo substitution, clearer empty/error states, notification controls and counts, Partner search button, order filters, pickup codes, and profile spacing. No fake images are substituted for missing product photos.
- The active static listing-detail page is `/buyer/detail?id=<UUID>`; removed the obsolete six demo listing paths. Old bookmarked demo IDs will no longer be generated.
- Remaining static values such as role labels, category labels, navigation links, FAQ text, theme tokens, branded sign-in artwork, validation rules, and the academic payment simulation are intentional, not fake database records. Unused legacy UI helper modules are not active data sources. Backend test fixtures and seed utilities, if any, are not deleted.

### Listing and UI fixes

- Blank listing wizard with clickable validated steps and retained fields, plus a live preview. The registered business address is a real default, not sample data.
- A selected JPEG/PNG/WebP (up to 5 MB) is required for a new listing. The image is sent through `/listings/{id}/image`. Create and upload are separate backend requests: if upload fails after creation, the page reports the partial result and can retry the same listing without creating another. Check My Listed Items before retrying an uncertain creation request. Actual camera capture is not simulated; use a real photo file.
- Expiry and cutoff timestamps use UTC+08:00/Asia/Manila; reject past expiry on publishing. Split date/time controls, preserve AM/PM, and use Philippine display times. Whole-peso +/- buttons and arrow keys still permit manually typed centavos. Backend discount limits and authoritative stock constraints remain enforced by the server.
- Improved responsiveness and removed the app-wide maximum width, fixed field alignment, resized actions/dropdowns, added loading feedback, and improved empty states. The Seller/Admin screen internals were redesigned to support live data, not pixel-identical to the old mock screens.

### Authentication

- Animated confirmation loading state. Increased timeout allowance for cold backend requests; use a successful profile creation response directly, and recheck `/me` after failures instead of repeatedly creating profiles. Clearer message when setup cannot be confirmed.
- Duplicate registration responses use a neutral check-email screen with links to login and recovery, preserving Supabase's account-enumeration protection. A successful signup response is not treated as proof of delivered email.
- Preserved role guards, existing 25/30-minute session flow, password visibility, and pending approval. Improved the inactivity dialog spacing.
- The backend source in this ZIP already generates role-specific approval notices; old Partner approval records receive corrected frontend wording. Email callbacks still depend on Supabase redirect configuration.

## API mapping

| Screen | Actual API (relative to configured /api base) |
|---|---|
| Seller listings | GET /listings/mine; POST /listings; PATCH/DELETE /listings/{id}; POST /listings/{id}/status; POST /listings/{id}/image |
| Seller surplus | POST /listings/{id}/offer-to-partners |
| Seller handover | GET /orders/mine; POST /orders/{id}/ready, /picked-up, /delivery; GET /orders/{id}/receipt |
| Seller analytics/reviews | GET /seller/sales?days=7; GET /seller/reviews; GET /orders/mine; GET /listings/mine |
| Seller profile | GET/PATCH /me; POST /me/logo |
| Admin users | GET /admin/users; POST /admin/users/{id}/ban or /unban |
| Admin decisions | GET /admin/decisions; existing GET/POST /admin/approvals |
| Admin moderation | GET /admin/listings; POST /admin/listings/{id}/flag or /unflag; DELETE /admin/listings/{id} |
| Admin sessions | GET /admin/sessions |
| All notifications | GET /notifications; POST /notifications/{id}/read or /read-all |

## Verification performed in the editing environment

- Astro standalone diagnostics: 94 files, 0 errors, 0 warnings, 0 hints.
- TypeScript `tsc --noEmit`: pass.
- Service worker syntax: pass.
- `node --experimental-strip-types --test tests/frontend-form-utils.test.mjs`: three tests passed (Manila timezone/AM-PM, invalid dates, whole-peso increment and manual centavos).
- Full Astro build attempted but blocked by missing Linux-native Rollup binary: the uploaded node_modules is Windows-specific. The Windows project should run its normal build locally. No dependency changes were made to work around this.
- No browser or authenticated live backend end-to-end tests were run here. Source checks do not establish that every live operation is working.

## Backend / deployment dependencies and limitations

- Verify Render is running the matching backend version. The ZIP contains the routes used by this patch; deployed routes may lag the repository.
- The earlier intermittent `/me/profile` HTTP 500 cannot be diagnosed conclusively without Render logs. Frontend timeout recovery is not a substitute for fixing server exceptions or transactional race conditions.
- Image/logo uploads depend on configured Supabase Storage. A failed image upload may leave an active listing without its image; the current API has separate create/upload endpoints, not an atomic create-with-image endpoint.
- The backend's admin user, decision and moderation endpoints return capped lists (up to 200). User search calls the server for a narrower result; comprehensive pagination would need backend work.
- Active Sessions is based on recent activity timestamps, not exact open connections, and the API does not expose client IP addresses. Shop profile category tags are not supported by the current schema. Seller order responses provide order/buyer IDs rather than buyer usernames; no fictional customer name is shown.
- Supabase callback allow-list, email delivery limits, storage settings, API secrets, and server deployment need project-owner access if incorrect. Do not share secrets.
- Offline support remains a read-only public fallback; protected operations require connectivity. No real payment credentials are collected.

## Retest in order (use local frontend and approved test accounts)

1. `npm run check`, `npm run build`, then run the test command above. Use `npm run dev` to open the app. Use distinct browser profiles for each role.
2. Seller: open all screens with your newly approved account; ensure the bakery demo records are gone. Publish a uniquely named safe test listing, with an expiry in the future in Philippine time, genuine photo, original price 100, discounted price 60, quantity 10, pickup and optional delivery. Check the photo and fields in My Listed Items and Manage Listings. If using the shared backend, coordinate test records and clean them up when done.
3. Buyer: refresh Shop; search that name, save/compare, add to cart, update/remove quantities, checkout with pickup. Ensure price, date and stock agree. Seller marks ready; Buyer provides pickup code; Seller confirms pickup. Buyer verifies history, receipt and review; Seller verifies review and analytics.
4. Test delivery separately: select delivery at checkout and verify fee, address, simulated payment, ready/out-for-delivery/delivered, and history. Verify stock and notification changes.
5. Seller: create separate test listings, move one to a paid partner offer and another to a donation. Partner buys where authorized, claims donation, checks pickup code or delivery, receives order, marks distributed and opens Distribution History.
6. Admin: confirm new accounts appear, past approvals reflect actual decisions, moderation shows actual listings, and recent sessions are real. Test ban/unban and flag/remove only on authorized disposable test records. Confirm permission enforcement.
7. Auth: registration, confirmation, pending approval, duplicate email response, forgot/reset/change password, cross-tab session behavior, logout, and idle warning. Test light/dark modes, resize and mobile layouts, empty states, API error states, recent searches, and offline fallback.
8. Re-run automated checks after any edits, then push to a new feature branch for review. Do not assume a successful build proves integration or merge directly into production without team review.
