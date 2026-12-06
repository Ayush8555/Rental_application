# Progress

Status per phase. "Done here" = built and checked in code. "Needs you" = needs
a real account, device, server or a person, so it cannot be ticked from the
repo alone.

Last update: 27 Nov 2026.

## Phase 0 — Setup

Done here
- Repo layout from section 5; CLAUDE.md, BUILD_PLAN.md, PROGRESS.md, DECISIONS.md, SECURITY_REVIEW.md.
- Backend skeleton (P0-10): Fastify, TypeScript strict, Prisma, Zod, pino with redaction, health
  endpoint, error handler, helmet headers, Redis rate limit, CORS only for the admin origin.
- Admin skeleton and design tokens (P0-11, P0-14).
- Flutter app (P0-12): package `in.rentnook.app`, flavors dev/staging/prod, tokens, fonts bundled
  (Sora, Noto Sans, Noto Sans Devanagari, Phosphor icons), Riverpod + go_router + Dio, no cleartext,
  release config from section 16. Component gallery at `/gallery` in debug builds.
- CI (P0-13): lint, typecheck, tests, npm audit, flutter analyze/test, Gitleaks, Semgrep.
- Seed data (P0-15): 5 cities, 12 areas, 6 categories, 40 listings, 4 plans, 8 listers.
- Infra: docker-compose, Caddy (HTTPS, headers), Postgres roles, backup/restore/deploy scripts.

Needs you
- P0-01/02 company accounts, D-U-N-S, Play Console. P0-03/04 Firebase projects and key restrictions.
- P0-05/06/07 domain, servers in India, buckets. P0-08 branch protection and secret scanning on GitHub.
- P0-16 Sentry projects and uptime monitor (backend already reads `SENTRY_DSN_BACKEND`).
- Gate: port scan, header scanner on staging, Flutter build on a real phone.

## Phase 1 — Foundation

Done here
- Schema v1, auth middleware, login/refresh/logout with rotation and reuse detection (P1-01..03).
- Rate limits: /auth 10/min per IP, 5/min per device, global 100/min (P1-04).
- Profile, consent log, cities + waitlist, categories (P1-05..07).
- Admin auth: Argon2, TOTP, backup codes, CSRF + Origin check, lockout, idle timeout, roles,
  first Super admin by CLI, invites by link (P1-08). Audit log + viewer (P1-09).
- App A-01..A-07, admin W-01..W-05, public P-01.
- Tests: token expiry/signature/alg none, blocked user (T17), refresh reuse (T16), same response
  for new and existing numbers (T22), admin routes with user token (T2), lockout, CSRF (T14).

Needs you
- Real OTP on a real Indian number; foreign number refused by Firebase SMS region policy.
- UI review on real phones; Daman Singh to review draft Privacy/Terms.

## Phase 2 — Listings, search, WhatsApp

Done here
- Listings, images, favourites, blocks, reports, search log, full-text + trigram index.
- Upload pipeline: signed URL → magic-byte check → 8,000 px and 5 MB caps → WebP re-encode
  (EXIF/GPS gone) → random names.
- Search with filters, sort, cursor (max 50), closed-city items never shown, no phone in output.
- WhatsApp contact: logged in, App Check, not blocked, LIVE, 30 owners/day.
- 3 reports auto-hide. Share page `/i/<shortId>` and assetlinks.json.
- Tests: T1, T3, T9, T10, T11, T12, T13 (source side), T18, T21.

Needs you
- 8 photos on slow 3G, search speed with 5,000 items on staging, exiftool check on staging files,
  WhatsApp on 3 phones, first human check (section 10).

## Phase 3 — Plans, payments, notifications, admin

Done here
- Plan builder with every 12.1 field and live preview; snapshot on purchase; stacking and upgrade;
  expiry job with 7/3/1 reminders, idempotent; city closed pauses days.
- Free/trial plans with per-user and per-device limits, optional approval queue.
- UPI: server-built `upi://pay` link and QR, 12-digit UTR, unique across all payments forever,
  3 pending max, 10 submissions/day, screenshot in private storage (10-min links, 180-day delete).
- Approval in one transaction with row lock + idempotency key; coupon re-checked inside the lock.
- Boosts with city cap and queue; notifications (push + in-app) in English and Hindi; broadcasts.
- Admin W-08..W-13; app A-16..A-23.
- Tests: T4, T5, T6 (4 parallel approvals → 1 subscription), T7 (5 parallel → 2 coupon uses), T8.

Needs you
- ₹1 real UPI loop on staging with a real push. ZAP baseline on staging admin. Daman Singh approves the look.

## Phase 4 — Play Store ready

Done here
- Account deletion in app (OTP re-check) and on the web, job removes photos and anonymises (P4-01/02).
- Legal pages with grievance officer, retention table, refund rules (P4-03 draft).
- Permissions: INTERNET, notifications, coarse location only (P4-05).
- Release config: targetSdk 36, minSdk 24, R8, debuggable off, no backup, no cleartext,
  App Links only, FLAG_SECURE on the UTR screen (P4-06). App Check in release (P4-08 code side).

Needs you
- Upload keystore and Play App Signing (P4-07), production environment (P4-09), store listing and
  content forms (P4-10/11), pre-launch report, closed track with 20+ testers (P4-12..14), MobSF scan,
  G1–G12 checklist.

## Phase 5 — Launch features

Done here
- Free trial, coupons, referral with device checks and monthly cap, share card image,
  request an item, near me, ID verification (Super admin only, 30-day delete), shop page,
  boost credits, Hindi everywhere, insights + CSV, auto-moderation flags.
- Tests: T7, T8, referral farming on one phone, ADMIN cannot see IDs, 30-day delete (time-shifted).

Needs you
- Native Hindi speaker review of `app/lib/l10n/app_hi.arb` and the Hindi help text.
- Release each card to closed testing.

## Phase 6/7

Not started: external security test, k6 load test, restore drill, staged rollout. Scripts for
backup/restore/deploy are ready in `infra/scripts/`.

## Checks run on 27 Nov 2026

| Check | Result |
|---|---|
| Backend tests (Vitest + Supertest, real Postgres + Redis) | 120 passed, 85% lines |
| Backend lint + typecheck | clean |
| Admin lint + typecheck + build | clean |
| Flutter analyze + tests | clean, 8 passed |
| Gitleaks on git history | no leaks |
| API Docker image | builds and serves /health |
| Caddyfile | valid (staging and production variants) |
| Semgrep | runs in GitHub CI (semgrep.dev was not reachable from the build machine) |

## App restyle + admin "Invite listers"

- App UI moved to the new look (teal welcome, Inter + Space Grotesk, 54px buttons,
  white bordered back button, soft category tiles, teal plan card on My items,
  new Profile layout with plan and invite cards). No screen or feature removed.
- Admin: new **Invite listers** page (`/referrals`) – counts, top inviters, list
  with filters, and "Cancel" for pending invites (writes an audit row).
  API: `GET /admin/referrals`, `POST /admin/referrals/:id/void`.
- Tested: backend 124 tests (new `referrals-admin.test.ts`, masked numbers,
  page size cap, user token refused), admin lint + build, flutter analyze + test,
  and a click-through of every app screen on a web build.

## Speed and security pass (1 Dec 2026)

- Search and home feed: shared 20 s Redis cache with a version number that
  every write bumps (lib/cache.ts). Home feed 588 -> 5,862 req/s on one
  process, 10,306 on four. Search 999 -> 4,798. Featured row 1,642 -> 11,318.
- API can run several processes (`WEB_CONCURRENCY`), pool size from
  `DB_POOL_MAX`. Compose runs 2 processes x 10 connections.
- Title search index brought back (an earlier migration had dropped it) and
  now declared in schema.prisma so it stays.
- Admin: unused Noto Sans / Sora font packages removed (dozens of files),
  pages load on first open. Main bundle 565 -> 474 kB.
- Share card image in the new colours; items without a photo get a maroon
  panel instead of an empty box.
- Checks: backend 125 tests (new: cached search still drops a removed item at
  once), admin lint + build, Flutter analyze + tests, npm audit 0 in both
  (cross-spawn bumped), gitleaks: history clean; only hits are the local
  git-ignored .env and a common-password list in ignored dist/.
- Not run here: Semgrep (registry blocked in this sandbox; runs in CI).
- Load test commands: start the API with high RATE_LIMIT_* values, then
  `npx autocannon -c 100 -d 10 -H x-firebase-appcheck=<token> "<api>/listings?city=<id>"`.

## Phase 8A: in-app chat (2 Dec 2026)

Done, following docs/CHAT_PLAN.md with these decisions from the owner:
WhatsApp button stays next to "Chat"; mobile numbers are blocked in chat;
text only for now; any signed-in user can message an owner.

- Backend: Chat + ChatMessage (encrypted with CHAT_DATA_KEY), REST for
  start / inbox / messages / send / seen / typing, WebSocket `/ws` with
  one-time tickets and Redis pub/sub. Numbers refused in every common
  disguise, including split over two messages. Blocks, rate limits, push only
  when away (no message text in the push), 180-day retention, deletion.
- App: Chats inbox (home icon with unread count, Profile row), chat screen
  with bubbles, sent / seen ticks (seen in gold), typing dots, day chips,
  quick replies, safety note, scam warning, retry for failed sends, number
  warning as you type, reconnect with catch-up.
- Tested: 39 backend tests (163 total), 2 app tests (11 total), and a
  two-browser run: seeker sends, owner sees it live with unread badge, seen
  ticks reach the seeker, typing shows, reply arrives live, number refused.

Open:
- Push notifications for chat need Firebase set up (same as other pushes).
  Tapping a chat push does not open the chat yet: the app has no push-tap
  handler at all so far.
- Admin "chat reports" page from the plan is not built; reporting a person
  from chat goes into the existing Reports queue.
- Photos in chat: Phase 8B.

## Rentals, handover, ratings, reminders (2 Dec 2026)

Built so people have reasons to keep deals in the app (revenue stays with
lister plans and boosts, see the client page for the reasoning).

- In a chat the owner sends dates (rent worked out from the item's own rates
  unless they type an amount), the seeker confirms or says not now.
  Confirmed dates show as "Booked dates" on the item; overlapping bookings
  are impossible (per-item lock, tested with two confirms at once).
- Handover and return by the owner, with up to 4 private photos and a note.
- Ratings both ways after return (30 days, one each, no numbers in the
  text); shown on the item, in the chat header and on a ratings page.
- Reminders every hour: starts tomorrow, return today, late, rate it.
  Old proposals expire; bookings never handed over free their dates.
- Admin: "WhatsApp button" switch in Settings (Super admin).
- Profile: My rentals.
- Tested: backend 173 tests (10 new), app 12 tests, two-browser run of the
  whole flow.

Open: photos during handover use the phone camera; on the web preview the
camera may fall back to a file picker.

## Theme: QUICKETT "Purple Sand · All Purple" (app)
- Done: one palette in `app/lib/theme/tokens.dart` (purple primary #5B2D8E, sand background #F5EFE5, surface #FFFDF9, Rama green #00897B for stars, "Popular" badge and small highlights only). Radius: cards 16, buttons 13, inputs 14, tiles 16, chips 12, sheets 22. Dark status bar icons.
- WhatsApp buttons are now purple outlines (1.5px border, purple text). Refer and Rate buttons are purple. Scam warning in chat is red. Chat date chip is surface + border + muted text. Disabled buttons use the disabled tokens.
- Fonts kept (Manrope body, Courgette headings) because the spec limits changes to colours and radius.
- Tested: flutter analyze clean, 12 app tests pass, web build checked on 36 screens.
- Open: no icons sit on top of photos yet, so the "white circle, #111111 icon" rule has no place to apply. The app has no "List now" or "+" nav button. The admin panel still uses its own colours.

## Name, logo and compact categories
- App name is now "Quickett Rentals" (app text in English and Hindi, Android/iOS display name, share texts, public web pages, notifications, UPI payee default). Package id `in.rentnook.app` is unchanged on purpose: changing it makes a new app on the Play Store.
- Logo concept 1 ("Q Tag") is drawn in code (`app/lib/widgets/logo.dart`) and used on the intro and welcome screens.
- Home categories are one compact row that scrolls sideways; the first one is purple.
- Share card image and public web pages use the Purple Sand colours.
- Fixed: the pay screen said "Boost" for a plan payment, because the buy response had no plan name. Test added.
- Tested: backend 173 tests, app 12 tests, analyze and typecheck clean, 45 phone screenshots checked.

## Item page booking, chat item card, owner-only stats
- Item page redesigned: photo with round white buttons, category chip, rating with rentals done, "Rent for" 1 day / 3 days / 1 week, start date picker, refundable deposit, owner card, bottom bar Chat · WhatsApp · Book.
- Rent options come from the server (`quotes` on `GET /listings/:id`, worked out with `suggestRent`). The app never sends an amount.
- Book: opens the chat and calls `POST /chats/:id/booking-request` (seeker only, dates checked, booked dates refused, rate limited). The server writes the message with rent and deposit, saves the asked dates on the chat (migration `20261203100000_chat_booking_request`), and the owner's "Send rental dates" form starts with them.
- Chat shows the item at the top for both people ("You are chatting about this item" / "Arjun is asking about your item"). Chat push now says which item.
- Views, chats and WhatsApp taps are only in the owner's response (`stats` is null for everyone else). Ratings are public.
- Boost prices: already set by the super admin in Settings → Boost prices.
- My items icon in the bottom bar is Rama green.
- Tested: backend 176 tests (1 timing-flaky search-log test passes on rerun), app 12 tests, analyze clean, screenshots of the full flow.

## Truecaller 1-tap login + SMS OTP fallback
- Truecaller (Android): `truecaller_sdk` 1.2.0 (OAuth + PKCE, only for people with Truecaller and a verified account). The app gets an authorization code; `POST /auth/truecaller` swaps it with Truecaller (client id + code verifier, no secret exists) and reads the number from `/userinfo`. Client id goes in the app build (`-PtruecallerClientId=`) and the backend env (`TRUECALLER_CLIENT_ID`); empty = button hidden.
- SMS OTP is now made and checked by our server: `POST /auth/otp/send` and `/auth/otp/verify`. Provider `SMS_PROVIDER=msg91` live (needs `MSG91_AUTH_KEY` + DLT template), `dev` locally (nothing sent, code 123456; refused on staging/production), `off`. Code valid 5 min, resend after 30 s, 5 codes per number per hour, 5 wrong tries burn the code, IP and device limits. Redis keys use an HMAC of the number; the code is stored only as an HMAC.
- Both give back a one-time "phone token" (`pp_…`, 5 min, single use with GETDEL) that goes through the existing `POST /auth/firebase` login and the delete-account re-check, so the session code did not change. Firebase phone auth still works with `OTP_VIA=firebase`.
- Login screen: "Continue with Truecaller" on top when available, then "or get an OTP by SMS" with the number field. Tapping a button before ticking the consent box turns it red with a short note instead of a disabled button.
- `GET /settings/public` now has `login: {truecaller, smsOtp}`.
- New dependency: `truecaller_sdk` (official Truecaller plugin, Android only; MainActivity uses a transparent background and `singleTask` as its setup asks).
- Tested: backend 189 tests (13 new: OTP happy path, replay, wrong code x5, expiry, cross-number, cooldown and hourly cap, strict input, delete re-auth with another number's token, Truecaller PKCE exchange with a fake Truecaller server, rejection, non-Indian number), env checks for live config, app analyze clean, 12 app tests, web screenshots of the login screens.
- Open: Truecaller console registration (package + signing SHA-1) and the MSG91 DLT template are for the owner to do; Truecaller's own consent sheet can only be seen on a real Android phone.

## Truecaller number check for people without the Truecaller app (free)
- Android without Truecaller (or Truecaller users who pick "use another number"): the number field's Continue asks Truecaller to confirm the number. Truecaller sends its own SMS code, free. New screen `/verify-number`: code (auto-filled when Truecaller reads the SMS) + name → server.
- `POST /auth/truecaller/number` {accessToken}: the server asks Truecaller (`TRUECALLER_VERIFY_URL`, `/v1/otp/client/installation/phoneNumberDetail/{token}`, `clientId` header) whose number it is, then gives the same one-time phone token. Endpoint and response shape (`phoneNumber`, `countryCode`) were taken from public descriptions because Truecaller's docs site could not be reached from here; confirm on the first real-phone test.
- Missed call: removed (see below). Truecaller only sends its free SMS code.
- The name typed there is reused on profile setup.
- iPhone and web: our own SMS OTP (`SMS_PROVIDER`), which stays off until money is there.
- Tested: backend 191 tests (2 new), app analyze clean, 12 app tests, web screenshots of every state with a scripted Truecaller.

## Banners & posters from the admin panel; missed call removed
- Missed call flow removed from the app (screens, events, strings). The app asks for no phone or call-log permissions (P4-05, Play policy); Truecaller sends its free SMS code and the person types it (auto-filled when Truecaller reads it). A stray missed-call event from the SDK ends the check cleanly.
- New table `Banner` (migration `20261203120000_banners`): kind BANNER (Home slider) or POSTER (pop-up once per person), title, message, button text, image, link (none / category / one live item / https page), city or all cities, start and end, on/off, order, views, taps.
- Admin: new page "Banners & posters" (Grow). Upload image, live phone preview, filter by Live / Scheduled / Off / Ended, views, taps, CTR, turn on/off, edit, delete (confirm).
  - `GET /admin/banners` (paginated, max 50), `POST /admin/banners/image-upload` + `image-complete`, `POST /admin/banners`, `PUT /admin/banners/:id`, `POST /admin/banners/:id/active`, `DELETE /admin/banners/:id`. All need an admin session + CSRF, are rate limited (60/h per admin) and write an AuditLog row with before/after.
  - Images: signed upload to a private raw key, then checked and re-encoded to WebP (max side 1600, max 5 MB); non-images refused. The image key must match `banner/<uuid>.webp`, so a banner cannot point at another file. Old images are deleted on replace and delete.
  - Links: web links must be https with no user/password; category and item must exist (item must be live); end after start, at most one year.
- App: `GET /banners?city=` (strict) gives up to 10 live banners for the city + all-city ones and one poster, allow-listed fields only, signed image URLs, cached 15 s on the server. `POST /banners/:id/events` counts a view (once a day per device) or a tap (once a minute), rate limited 120/h.
  - Home: banner slider (2:1, auto-advances every 5 s, pauses on touch, dots). Poster pops up once per person (remembered on the phone) with a close button and the button text.
- Dependency: `npm audit fix` bumped `websocket-driver` 0.8.1 → 0.8.2 (inside firebase-admin, high-severity advisory GHSA-j7r2-xppq-m353). Lock file only.
- Tested: backend 204 tests (13 new in `banners.test.ts`: upload + audit, WebP re-encode, non-image refused, forged token / other file refused, dates / links / unknown fields, item link must be live, edit / off / delete audited and image removed, app user and missing CSRF refused, page size 51 refused, city filter + allow-list, ended banner hidden, view dedupe + tap count, bad city refused). App: analyze clean, 14 tests (2 new). Admin: typecheck, lint, build clean. npm audit clean. End to end in the browser: banner and poster made in admin → shown in the app → tap opens Cameras → poster not shown again → views and taps show in admin.
- Open: Truecaller number-check endpoint still to be confirmed on a real phone. The local dev storage sends no CORS header, so the Flutter web preview needs it; phones and live storage are not affected.

## Admin panel: new brand, user activity, reported chats, item review
- Admin panel now uses the app's Quickett Rentals brand: Q Tag logo (sidebar, login, favicon), Purple Sand colours in light and dark, title "Quickett Rentals Admin". Alerts use their own red token (`--alert`).
- User activity (new table `UserActivity`, migration `20261204090000_user_activity`): login, logout, search (words only, digit runs of 5+ replaced with `#`, max 80 chars), item view, save, chat start, booking request, WhatsApp tap, item add/edit, report, plan buy, boost buy, item request. Written in the background (never slows or breaks a request). Kept 180 days, removed with the account. Privacy policy updated.
- Admin → Users → a person now has tabs:
  - Activity: day-by-day timeline, filter by type, 50 per page (`GET /admin/users/:id/activity`).
  - Interested in: last login, 30-day counts, items they want (scored booked > chatted > WhatsApp > saved > viewed, with the owner), top searches, top categories (`GET /admin/users/:id/interests`).
  - Chats: who, which item, role, message count, dates. No message text (`GET /admin/users/:id/chats`).
- Reading a chat (`POST /admin/chats/:id/read`): Super admin only, only when one of the two reported the other (a person report, or a report on that chat's item), needs a reason, 30 per hour, writes `chat.read` to the audit log.
- Listers' numbers: "Show & call" asks for a reason, then shows a call button (`tel:`). Already audited; now also rate limited (40/h per admin).
- Item review is ON by default (`moderation.reviewNewItems`). New items wait in Listings → Review until an admin approves. A live item whose title, description, category, rent or photos change goes back to review; small edits (availability, deposit only) stay live. Admin can turn review off in Settings.
- Already there and unchanged: boost prices (Settings, Super admin), Plans page, block user (hides their items), audit log for every admin action.
- Verification badge: lister uploads an ID photo in the app (3 tries a day) → Super admin checks it on "ID checks" (signed 10-minute link) → approve sets `idVerified`, sends a notification, writes an audit row → badge shows on item card, item page, shop and chat, and "Verified only" works in search. The ID photo is deleted 30 days after the decision. It is a manual check, not e-KYC.
- Tested: backend 213 tests (9 new in `activity-admin.test.ts`: activity recorded without phone numbers; admin views allow-listed with no message text or phone; app user / signed-out refused, page size 51 and bad type refused, unknown user 404; 180-day clean-up; unreported chat 403 even for Super admin; report on another item does not open the chat, a person report does; normal admin 403, missing / extra fields 400, audit row; review flow incl. owner cannot approve and big edit goes back to review; review off goes live). Admin typecheck, lint, build clean. npm audit clean. Screenshots of every new screen.
- Open: bump the policy version in Settings so the app asks people to accept the new privacy policy.

## Privacy policy version bumped to 2026-12
- Default `legal.privacyVersion` is now `2026-12` (effective 2026-12-04); terms stay `2026-11`. The policy page lists the change ("2026-12: added app activity (kept 180 days) and when reported chats can be read").
- App: people who accepted an older version see a new "We updated our privacy policy" screen at start (and any navigation sends them back to it). It explains the two changes in English and Hindi, links to the full policy, and has "I agree, continue" (`POST /me/consents`) or "Sign out instead". Back button does nothing there. New sign-ins accept the current version on the login screen, as before.
- Tested: backend 214 tests (new: old-version user gets `consentRequired: true`, old version refused with `OLD_VERSION`, extra fields 400, new version accepted, policy page shows 2026-12); app analyze clean, 14 tests; web preview: old consent → policy screen → agree → Home, ConsentLog row `2026-12` saved.
- Note: if an admin ever saved the Legal block in Settings, that saved value wins over the default; then change Privacy version there to `2026-12`.

## Rental condition photos, return reminders, search alerts, reply time, recently viewed, similar items
Migration `20261205090000_trust_alerts`.
- Handover photos: lister must add at least 2 photos (max 4) and can add a note when handing over (`POST /rentals/:id/handover`). Renter then confirms "All good" or "Something's wrong" with a photo and a note (`POST /rentals/:id/received`).
- Return: lister picks Same as before / Damaged / Something missing; a problem needs a photo and a note. If there is a deposit, lister says whether it was given back (`POST /rentals/:id/return`). Damage or missing opens a rental problem automatically.
- Either side can report a problem from the card menu: not as shown, damaged, missing, deposit not given back (`POST /rentals/:id/issue`). Damage needs a photo. Each person can report a kind once per rental, up to 30 days after it closes.
- Admin → Rental problems (new page, sidebar badge, dashboard row): Open/Closed tabs; detail shows the 3 steps side by side (handover, renter check, return) with photos; "Mark as sorted" needs a note, notifies both people and writes `rental_issue.resolve` to the audit log (`GET /admin/rental-issues`, `GET /admin/rental-issues/:id`, `POST /admin/rental-issues/:id/resolve`).
- Condition photos are only visible to the two people and admins. They are deleted 90 days after the rental ends unless a problem is open.
- Return reminders job: start day, evening before, return day, and late notices (to both). Home shows a "Due back" card.
- Deposit: now required when adding an item (min ₹100). The app suggests one from similar items (`GET /listings/deposit-suggestion`), tap to use.
- Search alerts: save a search (words or category, max rent, verified only) from Search; daily job sends a notification for new matching items; Profile → My alerts lists and deletes them. Max 10 per person (`POST /alerts`, `GET /alerts/mine`, `DELETE /alerts/:id`).
- Reply time: lister shows "Usually replies in …" on item page, shop page and chat, from a nightly job (needs at least 3 chats in the last 60 days).
- Quick replies: tap-to-fill lines above the chat box, different for renter and lister, English and Hindi. Super admin edits them in Settings → Chat quick replies.
- Recently viewed (home row; guests kept on the phone) and Similar items (item page) (`GET/DELETE /me/recently-viewed`, `GET /listings/cards`, `GET /listings/:id/similar`).
- Terms section 5 and Privacy policy: renter returns the item in the same condition as the handover photos, pays the lister for loss or damage as settled through Quickett, else legal action; lister sets a refundable deposit. Policy version stays 2026-12 (app not live).
- Rental notices now show dates like "4 Dec" instead of "2026-12-04" (older saved notices keep the old text).
- Bug found and fixed: the photo add tile used `Pressable` only (it animates but does not tap). Now wrapped in `InkWell`, with a widget test.
- Tested: backend 234 tests (`trust-features.test.ts`: another user cannot see or change a rental, its photos or problems; handover with 1 photo refused; extra fields 400; damage without photo refused; admin resolve audited, normal user 403; alerts limited to 10 and only own deleted; page size over 50 refused). Admin typecheck, lint, build clean. App analyze clean, 19 tests. npm audit clean. All screens checked in the web preview with real API data; screenshots for every step.
- Open: gitleaks is not installed in this container (manual grep of the diff found no secrets). Insurance tie-up is a business step, not built.

## Trust level, rental agreement + receipt PDFs, rent payments (UPI/cash), lister earnings
Migration `20261206090000_rent_payments_agreement`.
- Trust level (`GET /me/trust`; also on item page, shop page and admin user detail): 5 checks: ID verified, 3+ rentals done, rating 4.3+ from 3+ ratings, reply rate 70%+, member 30+ days. All 5 = Trusted lister, 2+ = Rising, else New. Item page shows a chip; tap shows the facts. Profile shows "Profile strength" with what is left to do.
- Rental agreement: the renter confirms a booking only by ticking "I have read this rental agreement" in the app (`POST /rentals/:id/confirm` now needs `{agree:true, agreementVersion:"RA-2026-12"}`). The terms (version RA-2026-12, `src/modules/rental-agreement.ts`) and the booking details are saved with a hash at confirm, so later edits never change what was agreed (`GET /rentals/:id/agreement`).
- Payments: Quickett never holds money. Lister adds a UPI ID (Profile → UPI for rent, `GET/PUT/DELETE /me/payout`; UPI IDs with a mobile number are refused, since renters see the ID). From pickup day (start date − 1) the renter can "Pay {name}": opens the UPI app with the amount (QR as fallback), optional UTR, then "I've paid" (`GET /rentals/:id/pay`, `POST /rentals/:id/payments/:kind/paid`). Lister taps "Got it" or "Not received", or marks cash/UPI directly (`.../received`, `.../not-received`). Rent and deposit are separate lines. Deposit is no longer shown as due after return unless it was recorded.
- Documents: Agreement PDF (after confirm) and "Rental receipt" PDF (after rent is marked received; receipt no. like QKR-2612-XXXXXX). This is a receipt, not a tax invoice. Shared on WhatsApp or opened from the rental card through a 10-minute signed link (`POST /rentals/:id/documents/:doc/link`, `GET /docs/:token`, `Cache-Control: private, no-store`). Only the two people can get the link. PDFs show first names + city only, no phone numbers.
- Earnings (Profile → Earnings, `GET /me/earnings?month=`): rent marked received in the month (UPI/cash split), last 6 months chart, rent not marked yet, most rented items (90 days), never-rented items (live 14+ days) with a Boost button.
- Admin: rental problem detail shows booking ref, agreement time and payments (UTR last 4 only); user detail shows trust level with checks and the masked UPI ID (e.g. ra****@okaxis). Both are view only.
- New dependency: `pdfkit` 0.20.2 (+ `@types/pdfkit`) to make the agreement and receipt PDFs on the server. Fonts (Manrope, Courgette, Noto Sans Devanagari, all OFL) are in `backend/assets/fonts`.
- Bug found and fixed: two "Got it" taps at the same time could both write; now one transaction with a status check, and the receipt number is unique.
- Tested: backend 243 tests (`rent-pay.test.ts`: another user cannot read pay info, mark or claim a payment or get a document link; renter cannot mark received; lister cannot claim paid; pay opens on pickup day; confirm without agreement refused; UPI with phone number refused; expired/edited doc token refused; deposit not due after return). Admin typecheck, lint, build clean. App analyze clean, 22 tests. npm audit clean. Full flow checked in the web preview with real API data; screenshots for every step.
- Demo data only: 9 past returned rentals were added for the demo lister so the earnings chart has history (note `demo-history`). Not in seed files or migrations.
- Open: fill the company name, address and support email in admin Settings; the PDF footer shows "To be updated" until then. gitleaks is not installed in this container (manual grep of the diff found no secrets).

## Rental receipt redesign
- New layout: purple brand band, amount card with the total in words (Indian system: lakh, crore) and a status pill ("Paid in full", or "Rent paid" when the deposit is still due), key facts in one row (issued on, booking ref, paid by, days), lister and renter cards with initials, item block, payment table with a "Due" line for an unpaid deposit (not counted), subtotal, "Quickett Rentals fee ₹0 (free)", total, checked notes and a thank-you line. Still one A4 page; the thank-you line is skipped if it would not fit.
- Tested: `inrInWords` unit test (hundreds, thousands, lakh, crore, paise); backend 244 tests pass; both versions (fully paid, deposit due with a Hindi name) rendered and checked by eye.

## Google Play launch fixes
- Paid plans switch: `features.paidPlans` setting, **off by default**. Off: `GET /plans` lists only free/trial plans; paid `POST /subscriptions`, `POST /coupons/validate` and paid `POST /listings/:id/boost` return 403 `PAID_PLANS_OFF` (nothing is created). Boost with plan credits still works. App hides paid boost, "My payments" and boost buttons (shows Share instead) unless the switch is on or the lister has boost credits. Admin → Settings → App switches (Super admin only; changing it asks for the 2-step code; audited). Plans and Coupons pages show a notice while it is off. Reason: Google Play wants Play Billing for digital items sold in an Android app.
- Play review login: `REVIEW_LOGIN_PHONE` + `REVIEW_LOGIN_CODE` env (both or neither; easy codes refused at start-up). That number gets the fixed code and no SMS; same cooldown, hourly limit, 5 tries, single use, 5 min expiry. Code never returned or logged.
- Privacy policy: added UPI ID for rent, rent/deposit records, agreement record, trust level and earnings, Truecaller, MSG91, hand-off to UPI apps and WhatsApp, PDF link expiry, retention for these. "Crash reports" corrected to server error reports (the app has no crash SDK). Terms: rental agreement, paying rent, receipt is not a tax invoice, paid plans only when shown in the app, app chat wording. Version stays 2026-12 (app not live yet).
- Android: release build fails without `android/key.properties` (no debug-signed upload). Restricted permissions (call log, phone, SMS, all files, background location, advertising ID) removed in the manifest even if a library adds them.
- New `docs/PLAY_LAUNCH.md`: Play Billing explained, App access, content rating, financial features, Data safety answers, and the owner's to-do list.
- Correction to the earlier audit: the 18+ age line was already in the Terms, the Privacy Policy and the sign-up checkbox.
- Tested: backend 249 tests (new: paid plans off refuses paid plan/coupon/boost and lists only free; only Super admin with fresh 2-step code can switch, audited, extra fields 400; review login: fixed code only for that number, no SMS, dev code refused, single use, wrong tries lock, env validation). Admin typecheck, lint, build clean. App analyze clean, 23 tests. Privacy and terms HTML render with balanced tags.
- Found while taking screenshots: the Boost screen still listed the paid boost options (with no price) when paid plans were off and the lister had no credits. Now it shows only the explainer line in that case. Checked in the screenshot run; app analyze clean.
- Open: the Android release build could not be run here (no Android SDK in this container); run `flutter build appbundle --release` on the build machine. Package name `in.rentnook.app` vs brand Quickett: owner to decide before first upload.

## Sign-in with mobile number + password (sign-up and "Forgot password" by OTP)
Migration `20261207090000_user_password` (User: `passwordHash`, `passwordChangedAt`).
- Flow: enter number → `POST /auth/phone` (unique index lookup) says `password`, `signup` or `set-password`.
  - Registered: password screen → `POST /auth/login`. "Forgot password?" → OTP → new password → `POST /auth/password/reset`.
  - New number: sign-up form (name, password + confirm) → OTP → `POST /auth/signup` creates the account, then the usual profile/home.
  - Older accounts with no password yet: OTP → set a password (same reset route).
  - Signed in: Profile → Change password (`POST /me/password`, needs the current one).
- Password rule (owner's choice): 8–64 characters with at least one special character; no forced capitals. Also refused: very common passwords, fewer than 4 different characters, the user's mobile number (or its last 6 digits), hidden control characters. Text is NFKC-normalised so Hindi typed two ways gives the same password.
- Storage: argon2id hash (same settings as admin). Never returned, logged (log redaction covers password fields and phone tokens) or shown; admin user detail shows only "Set · changed <date>".
- Guessing: every 5th wrong password locks the account (15 min, then 1 h, then 24 h; counted for 24 h). Locked accounts are refused before the password is checked. Also 10 tries per number per 10 minutes plus the per-IP/per-device auth limits. Unknown number and wrong password give the same error and take the same time. Blocked/deleted status is shown only after the correct password.
- Reset: needs a fresh single-use OTP proof for the same number; signs out every other phone, clears the lock and sends a "Password changed" notification. Change password signs out other phones and notifies too.
- Sign-up checks the password, consent, city and "account exists" before spending the OTP proof, so a typo does not burn the OTP. Two sign-ups at the same time for one number: one wins, the other gets 409.
- Removed: `/auth/firebase` (it created accounts without a password). The Truecaller one-tap button on the phone screen is gone; Truecaller can still prove the number in the OTP step.
- Account deletion also wipes the password hash.
- Privacy policy (Password row, storage, retention, changelog) and Terms section 2 (keep the password secret, never share it or an OTP, change it if someone knows it) updated. `docs/PLAY_LAUNCH.md` reviewer steps now use number + password.
- No 2-step on user accounts (owner's choice); admin keeps its 2-step code.
- Tested: backend 283 tests; `password-auth.test.ts` (34 tests: number check, sign-up edge cases, wrong password/lock escalation and clear, concurrent guesses, NFKC, reset revokes sessions and needs the right number's proof, change password user A cannot change user B, extra fields 400, admin view shows no hash, argon2 parameters) and the older auth/lifecycle/OTP tests rewritten for the new routes. App: password rules, Hindi error text, sign-up button gating, password screen, and OTP → new password screen takes typing (28 tests, analyze clean). Admin typecheck, lint, build clean. npm audit clean. Manual secret grep of the diff clean.
- Security review fixes: sign-up and reset also answer "is there an account" before the OTP is used, so they now share the hourly number-check limits with `/auth/phone` (else they were a way around them). Reset now says "blocked" only after a valid OTP proof. Tests added for both.
- Also fixed: `listings.test.ts` "logs searches" was flaky under load (the search log is written in the background); the test now waits for the row.
- Checked in the web preview with the real API: sign-up (rules, mismatch, OTP, account made), sign-in, wrong password, forgot password (OTP, new password, eye show/hide), Profile → Change password (wrong current, success), admin user detail. Screenshots for each step.
- Open:
  - `/auth/phone` tells whether a number has an account (needed for this flow). Limited by App Check and per-device (20/h) and per-IP (100/h) caps (`RATE_LIMIT_PHONE_CHECK_*`).
  - A stranger who knows a number can lock that account for a while by typing wrong passwords; the owner can always get back in with "Forgot password" (OTP).
  - Android build not run here (no Android SDK).

## GitGuardian: 4 secrets detected (fixed)
- Cause: Postgres URLs with a password written in them: `ci.yml` (TEST_DATABASE_URL and DATABASE_URL, `ci-only-password`), `backend/test/global-setup.ts` and `backend/test/setup-env.ts` (`localdev`). All were throwaway test/CI database passwords, never a production value, but they should not be in code.
- Fix: CI's Postgres service now runs with `POSTGRES_HOST_AUTH_METHOD: trust` (the database lives only for the job and is reached only from the runner) and its URL has no password. Test defaults have no password; set `TEST_DATABASE_URL` in your shell if your local role has one (README shows how; the README no longer prints a password either).
- Also: the admin test passwords and the user test password are now made at random for each run, so no password literal is left in tests. `.gitleaks.toml` no longer skips test files or allow-lists these values.
- Old commits still hold the removed test admin password; `.gitleaksignore` lists those 4 history findings by fingerprint so CI's history scan passes (nothing current is ignored).
- Checked: gitleaks 8.28.0 (same as CI) over the full history, and 8.21.2 over every tracked file, with the repo rules and with the default rules (no allowlist): no leaks. Backend 283 tests pass with `TEST_DATABASE_URL` from the shell; lint and typecheck clean.
- Owner: the old values stay in git history, so mark the 4 GitGuardian incidents as resolved (test credential, removed). No rotation is needed for production. If your own computer's `rentnook` database role uses `localdev`, change it.

## CI fixes
- `security` failed once (dd02882): the history scan found the old test admin password after test files stopped being skipped; fixed with `.gitleaksignore` (above).
- `backend` failed once (2edfbc0): a flaky check. Three tests said "no 10 digits in a row in the response" to prove no phone number leaks, but random ids (UUIDs) sometimes hold 10 digits in a row. Now `expectNoPhones()` in `test/helpers.ts` checks the actual phone numbers of the people in the test and `+91`, which is what the check was meant to prove. Backend 283 tests pass.

## Availability calendar, closed days, pickup point, reviews preview, rent again
- Skipped on purpose (owner: "thoda baad"): bundles, weekly discounts, vacation mode, more languages.
- Availability calendar: the item page now shows a month calendar (6 months, Monday first) with booked days and days the lister closed, plus a key. `GET /listings/:id/booked` returns `kind: BOOKED | CLOSED` with dates only (no ids, no who).
- Closed days (new `ListingBlock` table, migration `20261208090000_availability_pickup`, CHECK end ≥ start, cascade on item delete): My items → ⋯ → Availability. `GET/POST/DELETE /listings/:id/blocks`; owner only (anyone else gets 404), App Check, 60 writes/h, at most 30 future periods, no past dates, up to 180 days ahead. Closing days that are booked → `DATES_TAKEN`; overlapping another closed period → `BLOCK_OVERLAP`. Runs under the same advisory lock as bookings, so a close and a confirm at the same moment cannot both win.
- Bookings: proposing or confirming over closed days → `DATES_BLOCKED`. In the app the chat's propose picker and the item page's start-date picker grey out taken days and do not let a range jump over one.
- Pickup point: on a confirmed or active rental the lister can share text (3–200 chars, cleaned like chat text, phone numbers refused) and, only if they tap "Use where I am", a pin rounded to 5 decimals (must be inside India; lat and lng both or neither). `PUT/DELETE /rentals/:id/pickup`; lister only (renter 403, others 404), 20 writes/h. Shown only to the two people and only while CONFIRMED/ACTIVE; wiped on return, cancel, decline and account deletion. The renter gets a "Pickup point shared" notification (no location in the notification) and an "Open in Maps" button. Not in admin views, the public item, the calendar or lists.
- Ratings: the item page shows the latest 2 reviews of the lister with "See all".
- Rent again: a returned rental (after rating) shows "Rent again" to the renter: opens the chat, or the item if the chat is gone.
- Privacy Policy: pickup point and closed days rows (who sees them, when deleted), retention rows, changelog. Terms section 5: pickup point and closed days. Version stays 2026-12 (not launched yet).
- Tested: backend 295 tests incl. `availability-pickup.test.ts` (12: overlap at both ends, confirm after a close, past/reversed/fake/too far/too long dates, extra fields, user A cannot close/list/open user B's days or delete a block through their own item, 30 cap, page size capped at 50, concurrent closes → one wins; pickup owner-only, renter 403, stranger 404, not before confirm, phone refused, half pin/outside India/extra fields 400, HTML stripped, wiped on cancel/return/account deletion, not on public item/calendar/other people's lists, no phone numbers in responses). App: 32 tests (range rules, calendar at 130% text and in Hindi, pickup states, rent again only for the renter). Lint, typecheck, flutter analyze, npm audit clean.

## Phase 6 hardening: pentest fixes
Fixes for the 27 findings (F-01 to F-27) of the Phase 6 penetration test. Nothing is committed; all changes are in the working tree.
Migration `20261209090000_pentest_hardening` (applied in dev): `Listing.afterReview`, `DeviceToken.deviceId`, and a backfill that wipes the pickup point from every rental that is not CONFIRMED/ACTIVE (F-09).

### What was found and how it was fixed
| ID | Finding | Fix |
|---|---|---|
| F-01 | Rented out → edit → "available" put an edited item live without review | Edits to LIVE **and** RENTED_OUT items go to REVIEW (flags, or review on + big change) and remember `afterReview`. "Available" / "rented out" on an item in review only change `afterReview`; approval returns it RENTED_OUT or LIVE. All status changes run in one transaction under the owner's capacity lock. |
| F-02 | Any admin could create/edit/delete plans and give free plans | `POST/PUT/DELETE /admin/plans` and `give-plan` need Super admin + fresh step-up. Admin UI hides the buttons for Admins and asks for the 2-step code. |
| F-03 | Phone filter bypassed by other scripts, keycaps, words, letters between digits, split messages | One shared normaliser (`lib/phone-guard.ts`): all Unicode digit blocks, circled/keycap digits, zero-width characters, look-alike letters, number words (English, Hinglish, Devanagari), "double/triple", short joiner words; dates with a 20xx year are skipped. Chat also reads the sender's last 3 messages (10 min) so a number split over messages is refused. Used by chat, listings, pickup text, names and UPI IDs. The app's pre-check (`chat_data.dart`) follows the same rules for single messages. |
| F-04 | Unlimited step-up code guesses | 5 wrong codes per session in 15 min end the session (`admin.step_up_locked` audit row); a locked account gets no code checks. |
| F-05 | Chat socket stayed open after logout | WS tickets carry the session family; the socket is refused if that sign-in is gone and re-checked every 60 s. Logout, refresh-token reuse, password change/reset and blocking close the matching sockets at once (close 4003). |
| F-06 | Login told known from unknown numbers; anyone could lock a stranger out | Lock and hints are keyed on an HMAC of the number, so unknown numbers answer exactly like real ones (same lock, same hint, same timing). New failure limits before the password check: 4 per device, 4 per IP + number (15 min), 30 per IP per hour (`TOO_MANY_FAILS`). One address can no longer lock an account (4 < 5). OTP reset clears the lock. |
| F-07 | Parallel item requests passed the 5/day limit | Count + create in one transaction under a per-user advisory lock; 20/h write limit. |
| F-08 | Parallel submits passed the plan item limit | `lockCapacity()` (advisory lock per owner) around every status decision: create, edit, submit, available, admin approve/restore. |
| F-09 | Stale-cancelled rentals kept the pickup point | All automatic closes (stale cancel, expire, cancel of proposals) wipe it; migration backfill for old rows. |
| F-10 | NUL byte in input gave a 500 | `parse()` refuses control characters in any string or key (body, params, query, headers) with a 400 before the schema runs. |
| F-11 | Zalgo text and number words in names | `nameRule`: letters/marks only, no stacked marks, no digits in any script, no phone number in words. Used by sign-up and profile. |
| F-12 | Writes without a rate limit | Limits added to listing edit/delete/status, chat seen/typing, notification read, device delete, rental confirm/decline/cancel/review/pickup delete, profile/consent, favourite and block delete, logout. Plus a backstop on every write: 1000/h per user (`RATE_LIMIT_USER_WRITES_PER_HOUR`) and per admin (`RATE_LIMIT_ADMIN_WRITES_PER_HOUR`). |
| F-13 | `/listings/:id/booked` had no strict query and showed hidden items | Strict empty query; 404 unless the item is public (LIVE/RENTED_OUT, city open, owner active) or the caller is the owner; `no-store` for the owner's view. |
| F-14 | Account deletion left open rentals | Starting deletion cancels PROPOSED/CONFIRMED rentals (dates freed, pickup wiped) and tells the other person without naming the leaver. |
| F-15 | Handover photos deleted from the wrong bucket, errors swallowed | `bucketFor(purpose)` everywhere; `removeQuietly()` logs failures (kind and bucket, never the key) and carries on. |
| F-16 | Restore ignored why an item was hidden | Only ADMIN / MODERATION / REPORTS (or no reason) can be restored, and only if the owner is active, the city open, a plan active and a slot free. |
| F-17 | Admin login lock keyed on email only | Also 4 failures per IP + email and 20 per IP (15 min) before the account lock; an account lock also ends that admin's sessions. |
| F-18 | Tokens in logged URLs | `logUrl()` drops query strings and redacts `/docs/<token>` and `/devices/<token>`. |
| F-19 | Full Prisma errors in logs | `errorSummary()` logs only type, code, model and field names for database errors. |
| F-20 | Replaced session's access token still worked; refresh not tied to the phone | Sessions with `replacedById` are refused; refresh must come from the same device id as the session. |
| F-21 | Anyone could take over a push token | A token moves to another account only from the same phone, or when its owner has no live sign-in there; otherwise the call answers ok and changes nothing. |
| F-22 | Shop page of a blocked owner still public | `/s/:shortId`, share card and `/listings/by-short` need the owner ACTIVE (item page, `/shops/:id` and `/listings/:id` already did). |
| F-23 | Admin logout and session revoke not audited; catalogue lists not paginated | `admin.logout` and `admin.session_revoke` audit rows (another admin's session gives 404). Cities, areas and categories are paginated (max 50); the admin panel reads all pages. |
| F-24 | `TRUST_PROXY=true` and an admin allow-list open to everyone | `TRUST_PROXY` takes a hop count or proxy addresses; `true` is refused on staging/production; compose uses `1`. Production refuses to start without `ADMIN_IP_ALLOWLIST` (IPs/CIDRs, no `0.0.0.0/0`); compose refuses to start without `ADMIN_ALLOW_IPS`, and Caddy now also guards `/admin/*` on the API host. |
| F-25 | Firebase SDK loaded from a CDN without SRI | The two compat files of `firebase@10.14.1` are copied unchanged from the npm package to `public-pages/static/`, served from our origin with `integrity` + `crossorigin`. The delete page's CSP allows gstatic only for `/recaptcha/`. No new dependency (same SDK and version as before). |
| F-26 | `dump.rdb` in the repo | Deleted; `*.rdb` in `.gitignore`. |
| F-27 | Admin could be served by `vite preview` | Server setup says the panel is served only by Caddy; `vite preview` is bound to 127.0.0.1 and sends the same security headers. |

### How it was tested
- New `backend/test/pentest-fixes.test.ts` (59 tests): F-01 (rented out → edit → available stays in review; approval goes back rented out or live; user B cannot change A's item), F-03 (15 bypass shapes caught, built from the test number helper; split messages; ordinary prices, dates and specs untouched; UPI), F-06 (known vs unknown give identical answers; per IP+number and per device limits; account not locked from one address), F-07 and F-08 (10 parallel requests → 5; parallel submits / "available" → 1 live with a limit of 1), F-10 (NUL in field, key and query → 400 with only `{error}`), F-11, F-12 (write backstop), F-16, F-18, F-19, F-20, F-21 (user B cannot move or delete A's token; same phone can), F-22, F-23 (pagination), F-24 (env rules, CIDR list, 403 outside the list over HTTP), F-25 (hashes match the files, page renders SRI), F-26.
- Added to existing files: `admin-auth.test.ts` (F-02 plans and give-plan: Admin 403, Super admin without step-up 403; F-04; F-17 per-address limits and spray; F-23 audit, admin A cannot end admin B's session), `chat.test.ts` (F-05: logout closes that phone's socket only, old ticket refused, password change closes other phones), `availability-pickup.test.ts` (F-09, F-13, F-14, F-15).
- Updated tests for the new rules: refresh calls send the device id; plan edits use a Super admin with step-up; password lock keys; the per-device auth test; hidden characters now give `VALIDATION`; the production config test sets an admin allow-list.
- Results: backend 367 tests pass, `tsc --noEmit` and `eslint .` clean, `npm audit` 0 vulnerabilities. Admin: `tsc -b`, lint and build clean, `npm audit` 0. App: `flutter analyze` no issues, `flutter test` 32 pass. Dev API (:4000) and admin (:5173) still answer.

### Open
- `dump.rdb` (dev Redis data) is still in git history. Dev-only data, but if the repo is shared, remove it from history and treat dev sessions in it as burnt.
- `ADMIN_IP_ALLOWLIST` / `ADMIN_ALLOW_IPS` need the real office/VPN addresses before the next deploy (both refuse to start without them).
- An attacker using many addresses and devices can still lock a user account (5 failures) or an admin account; the user gets back in with "Forgot password" (OTP). This is the cost of having an account lock at all.
- `/auth/phone` still tells whether a number has an account (needed by the sign-up flow); unchanged and still capped per device and per IP.
- The app's phone pre-check does not look at earlier messages; the server does and is the one that decides.
- gitleaks is not installed in this environment, so it was not run here; CI runs it.

### Round 2
Second round from the same tester (round 1 is commit 185b2d3). Nothing is committed; all changes are in the working tree. No database migration was needed.

| ID | Finding | Status | Fix |
|---|---|---|---|
| R2-01 | Phone filter bypasses: emoji gap, long letter gap, regional number words, number over 5 messages, reversed number, RTL override, 13 spaces / U+3164 gap, spaced letters, homophones | Fixed | `lib/phone-guard.ts`: Unicode format characters (`\p{Cf}`), Hangul fillers and variation selectors are dropped before the check; gaps between digit groups join when they hold no letters (any length, so emoji and long space runs), one short word, up to 6 "joiner" words ("first half … second half is …", "starts … ends") or, across messages, up to 4 letters. Number words for Marathi, Bengali, Gujarati, Punjabi, Tamil, Telugu and Kannada; spaced letters ("n i n e") are read as one word; homophones ("ate", "for", "to", "won") count only in a run of 3+ number words, so "I ate for two days" is left alone. The text is also read backwards to catch reversed numbers (with or without an RTL override). Chat reads the last 6 messages. `parse()` strips format characters and Hangul fillers from every string it validates (ZWJ/ZWNJ stay for Indic scripts and emoji), and `stripHtml` does the same. Item requests and the payout name are refused with 7+ contact digits (dates and money amounts are not counted); requests with a number are refused, not cleaned. |
| R2-02 | Category extra fields skipped review and scam checks | Fixed | A changed `extra` is a big change (back to review when review is on). Extra values are cleaned like the description and included in `moderationFlags` (scam words), on create, edit and on submit/available, where the flags are now worked out again from the current item. |
| R2-03 | Count-then-write races (contactsPerDay, newAccountListingsFirstDay, MAX_ALERTS, pendingPaymentsMax, referral device) | Fixed | New `lib/locks.ts` `withLock()` (transaction + `pg_advisory_xact_lock`). Every count-then-write in the backend was reviewed; now under a per-person (or global) lock: contact, new-account items, alerts, favourites, paid plan and paid boost orders (pending payments, offer and coupon checks), referral apply (per device), referral reward (per referrer), last-Super-admin check, admin broadcasts per day. The reports-to-hide step only notifies once. Already locked before: item requests, plan capacity, closed days, free plans. |
| R2-04 | `/%61dmin` skipped the admin checks | Fixed | Requests whose path holds a percent-encoded unreserved character are refused with 400 `BAD_PATH`. `isAdminRequest()` treats a request as admin when the routed path or the decoded, lower-cased, slash-collapsed path starts with `/admin`; the allow-list, cookie auth and CSRF all use it. |
| R2-05 | Blocking left rentals open | Fixed | A user block cancels PROPOSED/CONFIRMED rentals between the two people; an admin block cancels all of that person's open, not handed over rentals. Both wipe the pickup point (`NO_PICKUP`), free the dates and tell the other person (the name is shown only as "The other person"). ACTIVE rentals keep going with the pickup point wiped. The admin block audit row records `rentalsCancelled`. |
| R2-06 | Account lock from 2–3 addresses | Fixed | User login: a phone that has signed in to the account before is not stopped by the account lock and its typos do not count towards it (the per-device limit still applies). The lock grows past 15 minutes only when the failures came from 3+ different devices/addresses. Admin login: the account lock applies only to IP + browser pairs that have not finished 2-step sign-in before. "Forgot password" still clears the lock. |
| R2-07 | 22+ GET routes accepted unknown query fields | Fixed | New `plugins/strict-query.ts`: a preValidation hook refuses any query key on routes that take none, and lists the routes that parse their own query strictly (or take named keys, e.g. `/ws?ticket`). Public web pages (`/`, `/privacy`, `/terms`, `/delete-account`, `/i/…`, `/s/…`, `/r/…`) drop tracking parameters (`utm_*`, `fbclid`, `gclid`, …) instead of answering 400. |
| R2-08 | Sign-in without a device id | Fixed | Login, sign-up, OTP verify, password reset, Truecaller and refresh need a valid `X-Device-Id` (400 `DEVICE_REQUIRED`). A session with no device id cannot be refreshed. The app always sends the header (`core/api.dart`, including the refresh call); when the Android id cannot be read it now uses a random id kept in secure storage instead of the shared value `unknown-device`. |
| F-21 (rest) | A forged `X-Device-Id` still moved a push token | Fixed | The phone is taken from the caller's own session, not the header. A token moves only when the caller's session device equals the token's device, or when the token's owner has no live session at all. |
| R2-09 | Any admin could turn item review off | Fixed | `moderation` is a Super admin setting with step-up; the change is audited (`settings.moderation`). The admin panel shows it disabled for Admins (Settings page and the Listings switch) and asks for the 2-step code. |
| R2-10 | Allow-list could be split into halves of the internet | Fixed | In production each `ADMIN_IP_ALLOWLIST` entry must be an IP or a CIDR no wider than /16 (IPv4) or /32 (IPv6); `0.0.0.0/1,128.0.0.0/1` and `::/1,8000::/1` are refused. Both `ADMIN_ALLOW_IPS` (Caddy) and `ADMIN_IP_ALLOWLIST` (API) are documented in `infra/.env.example`; compose passes `ADMIN_IP_ALLOWLIST` to the API and refuses to start without it. |

Dev data left alone as asked: the tester's `pentest-admin@rentnook.test` admin account and the `limits` settings row in the dev database.

#### How it was tested (Round 2)
- New `backend/test/pentest-round2.test.ts` (60 tests): R2-01 (14 bypass shapes caught, built from the test number helper; 5-message split; the 6 ordinary texts from the report left alone; small numbers over several messages not joined; chat refused on the 5th part; request and payout name refused; RTL listing title cleaned), R2-02 (extra change → review; scam words in extra → review with review off and numbers removed; flags recomputed on submit), R2-03 (parallel: 10 contacts with limit 2 → 2; 8 new-account drafts → 3; 16 alerts → 10; 8 paid orders → 3 pending; 5 accounts on one phone → 1 referral; 6 broadcasts → 3; 6 favourite saves → 1 row), R2-04 (`/%61dmin` → 400; every spelling of `/admin` blocked outside the allow-list), R2-05 (user block, admin block with audit, user B blocking A does not touch A–C rentals), R2-06 (trusted phone gets in while locked; 15 min with 2 sources, 1 h with 3; reset clears the lock; admin at the usual IP + browser gets in while locked, same IP with another browser does not), R2-07 (goes over **every registered GET route** and expects 400 with `zz_unknown: not allowed`; public pages accept `utm_source`/`fbclid`), R2-08 (5 routes without or with a bad device id; null-device session refresh), F-21 (forged header does not move the token; token moves once the owner has no live session), R2-09, R2-10.
- Updated: `auth.test.ts` and `password-auth.test.ts` (device id on login/sign-up/refresh), `coverage-gaps.test.ts` (Admin gets 403 on the review switch).
- Results: backend 427 tests pass, `tsc --noEmit` and `eslint .` clean, `npm audit` 0 vulnerabilities. Admin: `tsc -b`, lint and build clean, `npm audit` 0. App: `flutter analyze` no issues, `flutter test` 32 pass. Dev API (:4000) and admin (:5173) still answer; `/%61dmin/…` gives 400 on the dev API.

#### Open (Round 2)
- The app's Dart pre-check (`chat_data.dart`) was not taught the round 2 shapes; the server decides and refuses them.
- "Trusted phone" relies on the device id, which a person who already knows the victim's device id could send. It is still held by the per-device failure limit. The same applies to the push-token rule: someone who signs in to their own account with the victim's device id can claim a token from that phone.
- Admin "trusted place" is IP + browser string; an attacker on the same office network who copies the browser string is trusted. The per-IP limits still apply.
- A new GET route that reads `req.query` must be added to `QUERY_ROUTES` in `plugins/strict-query.ts`; the route-walking test fails until it is.
- gitleaks is still not installed here, so it was not run.

### Round 3
Third round (round 2 is commit 6125017). Nothing is committed; all changes are in the working tree. No database migration was needed.

| ID | Finding | Status | Fix |
|---|---|---|---|
| R3-01 | Round 2 phone guard refused normal rental talk (day lists, times, price lists, budgets) | Fixed | `lib/phone-guard.ts` now decides by **separator and shape**, not by digit count. Groups join only across a tight gap (up to 3 symbols such as space . - / : or emoji, any amount of whitespace), joiner words ("then", "second half is"), or a chat-message break with up to 4 letters. Commas join only single digits. The joined run must be a mobile (10 digits, 6-9 first, optional 91/0) built from groups of 2-7 digits, or all single digits; two halves of 5+5, 4+6 or 3+7 may have up to 4 other words between them. Counting sequences ("6 7 8 9 10 11 12") are never joined; "and", "or", "to", "se" on their own make a list. Dates (full and short), times, money (₹, Rs, INR, /-), numbers after budget/rent/total/flat/sector/tower/order/id and the like, numbers before units (cc, GB, mm, days, baje...) and digits glued to letters (PS5, 1500D) are walled off. A second strict pass without walls still catches a plain 5+5 next to ₹ or a keyword. `contactDigitCount` (requests, payout name) counts the longest phone-like chain with the same rules, skipping counting lists and lists of round amounts. |
| R3-02 | Remaining bypasses | Fixed | English tens and teens ("ninety eight seventy six") and the Hindi 10-99 words (अट्ठानवे, छिहत्तर, चौवन...) become digits; a small table of misspellings ("nyn ait sevn sicks fiv thri tu wun zeero") counts in runs of 3+ number words; "98765 then later 43210" is caught (5+5 with a few words); chat reads every message the sender wrote in the last 10 minutes (up to 30 messages and 4000 characters), so 10 one-digit messages are caught; listing title, description and extra fields are read together on create and edit (400 `PHONE_NOT_ALLOWED`); look-alike letters inside one 10-13 character code with 3+ real digits ("9B7GS4E2IO") are read as digits. The admin review list shows "N digits that could be a phone number" (`digitsFound`) when 7 or more. |
| R3-03 | Blocked owner could still set the pickup point and push the blocker | Fixed | `PUT` and `DELETE /rentals/:id/pickup` use the same block check as chat (403 `CHAT_BLOCKED`), so no text is stored and no push is sent. |
| R3-04 | IPv4-mapped IPv6 entries opened all of IPv4 | Fixed | New `lib/ip.ts`, shared by the start-up check and the request check. Mapped and compatible IPv6 entries (`::ffff:0:0/96`, `::ffff:0.0.0.0/96`, `0:0:0:0:0:ffff:0:0/96`) are read as the IPv4 they carry and get the /16 rule. Other IPv6 entries must be global unicast (2000::/3) and /32 or narrower; `::1` is allowed only as `/128`. The allow-list stores mapped entries as IPv4 and checks mapped client addresses (any spelling) as IPv4 only. |
| R3-05 | Signing in with the victim's device id let C take the victim's push token | Fixed | A token that belongs to someone else moves only when that person has no live session on the token's phone (signed out or expired). Otherwise the call answers ok and changes nothing. |
| R3-06 | App Links for `/s/…` had no route | Fixed | `router.dart`: `/s/:shortId` (id checked like `/i/`) opens the shop screen; an `errorBuilder` sends any unknown link to `/home`. |
| R3-07 | `__proto__`, `constructor`, `prototype` passed on self-checked queries | Fixed | `strict-query.ts` refuses these keys on every route before any other rule. |
| R3-08 | Phone check slow on padded input | Fixed | Runs of 3+ identical spaces or symbols are cut to two while normalising, look-around gaps are bounded to 3 characters, windows are built step by step, and joined chat history is cut to 4000 characters. 10,000 spaces plus a letter: under 10 ms. |
| R3-09 | Release app could use plain HTTP defaults | Fixed | `main.dart` refuses to start a release build unless `API_URL` and `WEB_URL` start with `https://` (same fail-closed style as the Firebase check). |

#### How it was tested (Round 3)
- New `backend/test/phone-shapes.ts`, a shared table:
  - 52 ordinary texts: everything listed in the report, plus Hindi and Hinglish rental talk.
  - 46 phone shapes, all built from the test number helper. They include tens words in English and Hindi, misspellings, look-alike letters and a number after ₹.
- New `backend/test/pentest-round3.test.ts` (127 tests):
  - every ordinary text: not found, not changed by the listing cleaner, fewer than 7 contact digits
  - every phone shape: caught and removed
  - over HTTP: chat messages, item requests and a listing description with lists go through
  - R3-02: 10 one-digit messages refused; a tens-word request refused; a number split over title and description refused on create and on edit; admin `digitsFound`
  - R3-03, R3-04 (entries refused and accepted; mapped client forms), R3-05, R3-07
  - R3-08 timing: under 50 ms for 10,000 spaces plus a letter; under 250 ms for other padded shapes and a full 30-message history
- Updated `pentest-fixes.test.ts` F-21: the token moves on the same phone only after the owner signed out there.
- Results:

| Area | Check | Result |
|---|---|---|
| Backend | vitest | 554 pass, 21 files |
| Backend | `tsc --noEmit`, `eslint .` | clean |
| Backend | `npm audit` | 0 vulnerabilities |
| Admin | `tsc -b`, lint, build | clean |
| Admin | `npm audit` | 0 vulnerabilities |
| App | `flutter analyze` | no issues |
| App | `flutter test` | 32 pass |
| Dev servers | API (:4000), admin (:5173) | still answer |
| Dev servers | `?__proto__=1` on the dev API | 400 |

#### Open (Round 3)
- No route test was added for the app's `/s/` link and the error fallback. A router test would build the real home screen, which calls the API. Checked with `flutter analyze` only.
- Gaps the phone guard still has, accepted to keep normal talk working:
  - A number split as "98765 and 43210" (only "and" between) is not joined.
  - A number written as a counting sequence ("6 7 8 9 10 11…") is not joined.
  - A comma list of multi-digit groups is not joined.
- A ₹ or keyword in front of a 3+3+4 split hides it; the second strict pass only covers 5+5.
- R3-05 residual: when the owner has signed out on that phone, anyone who holds the token can claim it. The token's notifications for the old owner have stopped by then.
- The app's Dart pre-check still follows the round 1 rules; the server decides.
- gitleaks is not installed here, so it was not run.

### Round 4
Final round (round 3 is commit 0482c9c). Nothing is committed; all changes are in the working tree. No database migration was needed. R4-02 was not in the list sent to this round.

| ID | Finding | Status | Fix |
|---|---|---|---|
| R4-01 | Uneven splits and single digits around a joiner word slipped through ("98765 4 3 2 1 0", "9 8 76 54 32 10", "… five then four …", Hinglish "fir", Devanagari "फिर") | Fixed | `phoneWindow()` (the tester's proposed fix). All single digits may have one joiner word between them. Splits with several single digits join over tight gaps only, and never when the groups only grow ("7 9 12 15 18 21 24"). Devanagari joiners फिर, बाकी, बाद added (और counts as a list word, like "and"). The backwards reading now takes only groups of 2 or more digits, so a list read from the end is not a number. `contactDigitCount` also skips growing lists. |
| R4-03 | Reviewer hint missed numbers split far apart | Fixed | New `splitNumberHint()`: true at 10 or more loose digits (after dates, money, units and model names are left out), or when two digit groups within 40 characters reach 10 digits. The admin review list returns `maybeNumber` and shows "Digits spread through the text: check for a split phone number". Hint only; nothing is blocked. |
| R4-04 | Teredo (2001::/32) and 6to4 (2002::/16) ranges accepted | Fixed | Inside these ranges an entry must be /48 or narrower. |
| R4-05 | Pickup block check ran outside the write | Fixed | The pickup write and its block check run in one transaction under a per-pair advisory lock (`pairLockKey`). A user block takes the same lock. The push goes out only after a saved update. |

#### How it was tested (Round 4)
- `test/phone-shapes.ts`:
  - 9 new phone shapes for the round 4 bypasses, built from the test number helper. The round 3 table test runs them with the other 46 shapes.
  - New `MORE_ORDINARY` list with 77 messages: the tester's message set plus growing and shrinking lists.
- New `test/pentest-round4.test.ts` (98 tests):
  - every round 4 shape is caught
  - an uneven split is refused in chat over HTTP
  - every `MORE_ORDINARY` message is not found, not changed by the listing cleaner, and has fewer than 7 contact digits
  - R4-03: the hint function, plus the admin list returning `maybeNumber`
  - R4-04: tunnel entries refused and accepted
  - R4-05: a block and a pickup change sent at the same moment, five times. The pickup point is always empty afterwards, and a push exists only when the pickup was saved first.
- Results:

| Area | Check | Result |
|---|---|---|
| Backend | vitest | 661 pass, 22 files |
| Backend | `tsc --noEmit`, `eslint .` | clean |
| Backend | `npm audit` | 0 vulnerabilities |
| Admin | `tsc -b`, lint, build | clean |
| Admin | `npm audit` | 0 vulnerabilities |
| App | `flutter analyze`, `flutter test` | not run: the app was not changed this round |
| Dev servers | API (:4000), admin (:5173) | still answer |

#### Open (Round 4)
- Backwards reading now ignores single-digit groups. A reversed number typed digit by digit with spaces is not caught; it is still caught when written as one run or in groups of 2 or more.
- An admin block does not take the per-pair lock. The blocked user's sessions end at once, so they cannot set a pickup point afterwards.
- The round 3 open items still apply.

## Opening animation (splash)
- Done: the splash now writes "Quickett" in the Courgette hand, letter by letter, with a small green pen tip, then inks the letters, draws a green underline and shows the tagline. The word is finished at about 2.45 s (inside 3 s). When the app knows where to go, the word lifts away while the sand colour of the next screen grows from the middle (0.48 s), then the app opens the next screen.
- Letter outlines are taken once from the Courgette font (OFL) into `app/lib/widgets/wordmark_paths.dart`; drawn by `app/lib/widgets/splash_wordmark.dart`. Only theme tokens are used.
- Android launch screen is now plain purple (same as the Flutter splash), so there is no colour flash on start.
- With "remove animations" on, the word shows at once and the app goes straight on.
- How tested: flutter analyze clean; 34 widget tests pass (2 new: every letter parses to a closed outline; the animation runs to the end and plays the exit without errors). A 60fps video of the splash was made for the client.
- Open: none.

## Fix: buttons on the item page did nothing
- Found while recording the app walkthrough. `Pressable` only plays the press animation; it never runs `onTap`. Three places passed the action only to `Pressable`, so a tap did nothing:
  - item page: Back, Share and More (three dots) on the photo;
  - item page: the "Rent for" choices (1 day / 3 days / 1 week);
  - home: the category tiles.
- Fix in `app/lib/screens/browse.dart`: each now has its own tap handler (with the light haptic). The rent choices are also marked as selectable buttons for TalkBack.
- How tested: `flutter analyze` clean, 34 widget tests pass; in the web build Back and the 3 days choice now work (seen in the walkthrough recording). Share, More and the category tiles use the same fix but were not tapped in the recording.
- Open: none.

## Fix: request limit was per IP, which blocks many real phones at once
- Found while testing two app users at the same time: both got "too many requests" (429) on chats and rentals. The overall limit was 100 requests a minute per IP. In India most mobile users share a carrier IP (CGNAT), so one busy area could block everyone behind that IP.
- Fix (`backend/src/app.ts`, `backend/src/config/env.ts`):
  - signed-in people are counted per account (`RATE_LIMIT_USER_PER_MIN`, default 120); admins per admin;
  - signed-out requests are still counted per IP (`RATE_LIMIT_GLOBAL_PER_MIN`, unchanged at 100);
  - a new flood guard per IP (`RATE_LIMIT_IP_FLOOD_PER_MIN`, default 1200) runs before any token or session is looked up, so a flood cannot make the server do database lookups. `/health` is left out.
  - New keys added to `backend/.env.example`.
- How tested: new `backend/test/rate-limit.test.ts` (3 tests): two signed-in people on one IP each get their own allowance, signed-out use is still capped per IP, a junk token does not escape the IP cap, and the flood guard stops one IP even with a valid sign-in. The first test fails on the old code. Backend: 664 tests pass, `tsc` and `eslint` clean, `npm audit` 0.
- Open: the sign-in limits (`RATE_LIMIT_AUTH_IP_PER_MIN`, 10 a minute per IP for OTP and login) are also per IP and can trip behind a shared carrier IP at busy times. They also guard against SMS cost abuse, so they were not changed. To decide with the client.

## Fix: error when leaving a chat
- Found by tapping every button on the main screens (renter and lister) in the web build. Leaving a chat threw "Using ref when a widget is about to or has been unmounted is unsafe", then a null-check error. The chat screen called `ref.invalidate(chatsProvider)` inside `dispose()`, which Riverpod does not allow. So the chat list did not refresh (unread count, last message), and the screen's own cleanup was cut short.
- Fix in `app/lib/screens/chat.dart`: the screen keeps the provider container from `initState` and refreshes the chat list just after it closes.
- How tested: `flutter analyze` clean, 34 widget tests pass; in the web build, opening a chat and tapping Back no longer logs any error.
- The same tap-every-button run found no other dead buttons on home, search, item, chat, profile and My items. "1 Week" and "English" did nothing only because they were already selected.
- Open: none.
