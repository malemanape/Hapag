# Role 4 pre-push fixes — second patch

Apply over the first `Hapag-edited-files-only.zip` patch on `feat/buyer-flow-completion`. This ZIP contains only changed/new files, not an entire repository. Do not overwrite `.env` or remove existing source files.

## Changes
- Login, registration, reset and signed-in change-password fields have accessible show/hide controls. Busy buttons show changing action text; API profile requests have a timeout.
- Registration left column aligns to the top rather than moving with the role form height. Seller/Partner fields are disabled when not applicable. Added business-type selector, organization-type prompt, placeholders, inline phone/name/username/email/password checks and password matching, and an approval warning.
- Registration routes to `/check-email`; a fresh email confirmation link should route to `/confirm-email`, where the actual Supabase session is checked and the backend profile is created or loaded. The screen distinguishes completed setup, pending approval, and errors. The user is signed out before returning to login.
- Forgot-password request has a separate status panel. `/reset-password` checks the recovery link's session, permits a new password and presents a success screen with sign-in button. Expired links show a retry option. No confirmation of success without a verified session and successful API action.
- Same-origin tabs still share one Supabase login. A different user or sign-out hides the prior dashboard and returns it to login. Use different browser profiles or an incognito window to test separate roles. Idle timestamps are shared for the same user; the backend still authorizes all data calls.
- Shop filter layout, clear filters, empty states and Partner surplus empty state improved. Removed seed fallback for Role 4 Buyer/Partner API calls and sample sidebar account names/counts; notification counts are read from live API (up to the backend's 50-row limit). Static FAQ, categories, branding and generic photo placeholders are intentional.

## Supabase configuration (project lead)
Under Authentication > URL Configuration, add exact local redirect URLs:
- `http://localhost:4321/confirm-email`
- `http://localhost:4321/reset-password`

Also add the same two paths on the actual deployed domain and any approved Vercel preview origin. Verify the confirmation/recovery email templates use the Supabase confirmation URL and honor the requested redirect. Existing links cannot be corrected by a code change: request a new email after configuration. This implementation uses the existing implicit auth flow, matching the project's default Supabase client. Do not share tokens in screenshots.

## Seller login blocker (backend owner)
Observed: Supabase password grant HTTP 200, GET `/api/me` HTTP 403 with `profile_missing`, then POST `/api/me/profile` HTTP 500. Frontend has been adjusted to distinguish an authenticated but incomplete profile, handle a username conflict without assuming a profile exists, and avoid dashboard access until the server confirms role and active status. Exact cause of HTTP 500 is not visible in the browser; Render logs and DB state are needed. The existing endpoint accepts camelCase payloads and sets seller/partner pending status; do not change the role or approval in frontend to bypass the failure. Backend owner: check traceback, deployed schema/migrations, user/email/username uniqueness, role-specific profile insert and audit transaction. Do not retry repeatedly; first inspect whether a row was committed. No backend source changed in this patch.

## Remaining hardcoded-data audit (team follow-up)
`src/data/store.ts` is still used outside Role 4. Seller overview, listings/manage/add-listing, analytics, handover, reviews, shop-profile and notifications; Admin user management, moderation, decisions, sessions and notifications still include seed data or seed-rendered markup. `src/api/client.ts` retains Seller/Admin demo-mode behavior to avoid changing teammate-owned features without coordinated integration. `src/pages/buyer/listing/[id].astro` only emits legacy demo-path redirect notices; live Buyer listing links use `/buyer/detail?id=...` because the project is a static Astro build. `HelpCenter` static FAQ is intentional. Audit is source-level, not proof that all Seller/Admin pages are broken. No hardcoded production API URL found in `src`; API uses `PUBLIC_API_BASE_URL`.

## Verify before pushing
1. Stop dev server; extract this ZIP into project root. Run `npm run check`, `npm run build`, then `npm run dev`.
2. Test Login, incorrect credentials, Buyer/Seller/Partner forms (invalid phone, mismatched passwords, whitespace), check-email, new confirmation and recovery links, signed-in password change, cross-tab logout/account switch, and pending/approved accounts.
3. Test Buyer/Partner empty and populated results, filters, checkout, orders, distribution, notifications; verify no seed fallback when API is unavailable.
4. Resolve the backend 500 with the project lead, then push only the feature branch for a preview; don't merge until critical flows pass.

Static TypeScript and Astro diagnostics are available in the delivery message. Full local build and live authentication / database tests remain to be run on the user's environment; this environment has Windows-specific dependencies and lacks Linux Rollup. No secrets included.
