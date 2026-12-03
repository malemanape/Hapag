# Hapag – December 3 demo readiness patch

Apply on top of the previous December 3 patch (baseline: `webapp-secondserve (5).zip`). Only changed/new project files are included. No .env, credentials, node_modules, Git metadata or database migrations are included.

## Changes
- Login hero explains the marketplace rather than internal role destinations. Reduced-motion mode retains readable waiting feedback instead of frozen spinner; normal motion retains animation. Enable Windows Accessibility > Visual effects > Animation effects if you want continuous desktop spinners.
- Buyer: bounded comparison thumbnails and aligned comparison rows, clickable shop links and public shop details from the listing API, compact notification controls, cart removal/checkout cancellation confirmations, responsive cutoff controls, availability labels, stock-event refresh and filter-aware recommendations. Search history already stores up to ten recent unique terms per browser account; no new storage changes.
- Seller: bounded shop logo with custom upload, live preview, success toast, clearer sold/withdrawn labels, themed confirmations, preserved existing upload/edit flow. Manual sold-out with remaining recorded stock stays inactive on cancellation; automatically exhausted stock can return on cancellation. Reactivate requires remaining stock and valid expiry. Existing approved discount rules remain 15–90% for marketplace and free for donations.
- Partner/Admin: themed confirmation for distribution and approval, clear success feedback, bulk claim input consistent with API limit, and guard against inappropriate account-status transitions.
- Backend: seller mutation row locks use checkout's lock; duplicate checkout lines cannot bypass 100-unit marketplace cap; zero-stock and suspended-seller listings excluded from browse; public shop fields exclude private contact details; invalid explicit null listing updates rejected; stock events on listing creation/image updates.

## Verification and limitations
- Direct Astro language-service check: 96 files, 0 errors/warnings/hints.
- TypeScript `tsc --noEmit`: passed.
- Node utility tests: 5 passed.
- Isolated backend tests: 33 passed (including 11 new regression cases); installed FastAPI emits 6 deprecation warnings about HTTP status constant naming. Python source syntax parsed successfully.
- Full Astro production build blocked in this Linux workspace because the uploaded node_modules contains Windows Rollup binaries, not the Linux native module. Full API/database integration suite cannot run here (missing slowapi/asyncpg and dedicated test database). No live deployment, auth email, or transaction tests were performed by this patch session.

## Deploy
1. Extract into the repo root, replacing matching files. Run `npm run check` and `npm run build` on Windows.
2. Commit the accumulated changes on the existing feature branch after checking `git status`; push it and update/merge via the team's PR workflow.
3. Deploy both frontend and backend. The shop profile uses new optional response fields; the old API can show the shop name and listings but not its complete profile/logo until the backend is redeployed.
4. In Supabase Authentication > URL Configuration, check that the production Site URL and exact `/confirm-email` and `/reset-password` URLs are allowed. Both flows use the current frontend origin. Test the recovery flow with a disposable account on the production site; check the received link, reset the password, verify the new password works, and verify the old one no longer works.
5. Before presenting, do a short demo smoke check: seller listing -> buyer details/cart/checkout -> seller ready and pickup -> buyer history; seller donation -> partner claim -> seller pickup -> partner distributed; admin moderation. These are deployment checks, not a request to repeat the entire test sheet.
