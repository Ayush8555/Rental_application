# Security review

Reviewed against OWASP API Top 10 (2023), OWASP Top 10 (2025), OWASP Mobile Top 10 (2024),
MASVS and BUILD_PLAN sections 15–22. This is a record of what was checked and what is left;
it is not a claim that the system is "secure".

## Review 1 — 27 Nov 2026 (phases 1–5, whole repo)

### Found and fixed in this review
| Severity | Where | Issue | Fix |
|---|---|---|---|
| Medium | listings search log | A phone number typed into search would have been stored in SearchLog (insights must have no personal data) | Digit runs of 5+ replaced before logging; test added in `listings.test.ts` |

### Protections checked (each has a test that fails if it breaks)
| Area | What could go wrong | What stops it |
|---|---|---|
| Payment approval | Double click or two admins approve together | Row lock + status check + idempotency key; 4 parallel approvals give 1 subscription |
| Coupons | Parallel approvals use a coupon past `maxUses` | Coupon row locked and counted inside the approval transaction; 5 parallel → 2 uses |
| Free offers | Two taps, second account on the same phone, reinstall | Advisory lock, limit per account and per device id |
| Refresh tokens | Stolen token replayed; two refreshes race | Rotation with reuse detection (revokes all sessions); conditional update for the race |
| Admin 2-step | Code replayed inside its 30 s window | Used codes remembered for 90 s |
| Uploads | Bigger file than declared on S3 | `Content-Length` is part of the presigned signature |
| UTR | Rejected UTR reused by another account | Every UTR kept forever in `UtrAttempt` |

### Attack list (section 22) — automated in `backend/test`
T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13 (stored text is stripped; admin renders text
only and lint forbids `dangerouslySetInnerHTML`), T14, T15, T16, T17, T18, T20 (with enforcement on),
T21, T22. T19, T23, T24 need the release APK and real servers.

### Remaining risks (owner: Vimal Tiwari)
| Severity | Risk | Plan |
|---|---|---|
| ~~Medium~~ Fixed (Phase 6, F-24) | `TRUST_PROXY=true` trusted any X-Forwarded-For. | Now a hop count (`1` in compose) or proxy addresses; `true` refused on staging/production. |
| Medium | Admin step-up counts the login code for the first 5 minutes after sign-in. | Acceptable; revisit if the team grows. |
| Medium | A lister can enter any +91 number as the item's WhatsApp number. | Optional: OTP-verify a non-login WhatsApp number in Phase 6. |
| Low | Offset pagination lets a scraper read up to 2,000 rows per filter combination. | Rate limits + App Check; watch insights for abuse. |
| Low | Share card images are cached by listing `updatedAt` and kept until retention runs. | Add a lifecycle rule on `share/` in the photos bucket (30 days). |
| Info | Semgrep, ZAP, MobSF and k6 have not run against real staging yet. | Phase 4/6 gates. |

## Review 2 — Dec 2026 (Phase 6 penetration test, F-01 to F-27)

All 27 findings were fixed; details, tests and open items are in PROGRESS.md
("Phase 6 hardening: pentest fixes"). Tests: `backend/test/pentest-fixes.test.ts` plus
additions in `admin-auth`, `chat` and `availability-pickup` tests.

### Protections added
| Area | What could go wrong | What stops it |
|---|---|---|
| Moderation | Edited item made public without review (rented out → available) | Edits to LIVE/RENTED_OUT go to REVIEW; `afterReview` remembers the owner's choice |
| Plans | Any admin creates or gives plans | Super admin + fresh step-up; audit log |
| Phone filter | Numbers in other scripts, keycaps, words, split messages | Shared normaliser in `lib/phone-guard.ts`; chat reads the sender's last 3 messages |
| Admin step-up | Unlimited code guesses | 5 wrong codes end the session |
| Chat socket | Socket outlives logout | Ticket bound to the sign-in; kicked on logout / reuse / password change; re-checked every 60 s |
| Login | Account check and targeted lockout | Same answers for unknown numbers; per device, per IP+number and per IP failure limits before the lock |
| Limits | Parallel requests pass daily and plan limits | Advisory locks inside transactions |
| Input | NUL byte → 500 | Control characters refused in every parsed value |
| Sessions | Replaced access token works; refresh from another phone | Replaced sessions refused; refresh bound to device id |
| Push | Token takeover | Token moves only from the same phone or when the owner left it |
| Public pages | Blocked owner's shop page visible | Owner must be ACTIVE on every public page |
| Logs | Tokens in URLs, full database errors | `logUrl()` and `errorSummary()` |
| Admin network | Admin open to the world; spoofed client IP | Allow-list required in production (API and Caddy); hop-count proxy trust |
| Supply chain | CDN script changed under us | Firebase SDK self-hosted with SRI; CSP narrowed |

### Remaining risks
| Severity | Risk | Plan |
|---|---|---|
| Low | Many addresses and devices together can still lock an account for a while | Owner recovers with OTP reset; watch `admin.locked` / lock counts |
| Low | `/auth/phone` tells whether a number has an account | Needed by the sign-up flow; App Check + per-device/IP caps |
| Low | `dump.rdb` (dev data) remains in git history | Remove from history if the repo is shared |
