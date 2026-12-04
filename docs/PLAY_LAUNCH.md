# Google Play launch guide (Quickett)

What is already done in code, and what the owner must do in Play Console and on the server.
Answers below match what the app really collects (see the Privacy Policy at `/privacy`).

## 1. Done in code

| Area | What |
|---|---|
| Paid plans | Admin → Settings → App switches → "Sell paid plans and paid boosts" is **off by default**. When off the app shows only free and trial plans, hides paid boost and "My payments", and the server refuses paid plans, coupons and paid boosts (`PAID_PLANS_OFF`). Only a Super admin can change it, with the 2-step code, and it is audit logged. |
| Rent between people | Rent and deposit are paid by the renter's own UPI app or in cash, directly to the lister. Quickett does not collect it. This is payment for a physical rental, so Play Billing does not apply. |
| Reviewer login | `REVIEW_LOGIN_PHONE` + `REVIEW_LOGIN_CODE` env: that one number gets a fixed code, no SMS. Same limits, 5 wrong tries, single use, 5 minute expiry. Easy codes (123456, 111111…) are refused at start-up. |
| Release signing | A release build stops with an error if `android/key.properties` is missing (no debug-signed upload by mistake). |
| Permissions | Only internet, notifications and approximate location (asked when "Near me" is tapped). Call log, phone, SMS, all-files, background location and advertising ID are removed even if a library asks. |
| Privacy policy | Covers UPI ID for rent, rent and deposit records, agreements and receipts, trust level, earnings, Truecaller, MSG91, hand-off to UPI apps and WhatsApp. |
| Terms | 18+, rental agreement, paying rent in the app, rental receipt is not a tax invoice, paid plans only when shown in the app. |
| Account deletion | In the app (Profile → Delete my account) and on the web at `/delete-account`. |
| Target / 16 KB | targetSdk 36, 16 KB page size support, R8 on, backup off, no cleartext traffic. |

## 2. Google Play Billing, in short

Google wants **digital things sold inside an Android app** (subscriptions, unlocks, boosts, plans) to be paid
through Google Play Billing. Google takes a fee (15% on the first $1M a year for most developers, and 15% on
subscriptions). In India "User Choice Billing" lets you show your own payment option **next to** Play Billing
(fee about 4% lower), but not instead of it.

Selling a plan or boost by UPI to the company's own account from inside the app is the kind of thing that gets
an app rejected or removed. Physical goods and services (like renting a speaker from another person) are
exempt, so the rent flow is fine.

Plan: launch with paid plans off. When you want to charge listers, add Play Billing (Google Play Billing
Library via the `in_app_purchase` Flutter package, plus server-side receipt checks), then turn the switch on.

## 3. Play Console answers

**App access** (Policy → App content → App access): "All or some functionality is restricted". Add:
- Phone number: the 10 digits in `REVIEW_LOGIN_PHONE`
- Password: the password you set for that number (see below)
- Steps: Open the app → choose city → enter the number → Continue → enter the password → Sign in.
- Before you submit, create the review account once yourself: open the app, enter the review number, Continue,
  fill the sign-up form with a strong password (8+ characters, at least one special character), then enter the
  `REVIEW_LOGIN_CODE` as the OTP. Give Google that number and password. The code is only needed for sign-up
  or "Forgot password", so Google normally never uses it. Do not reuse this password anywhere else.
- Note: "Rent is paid between users through their own UPI app or in cash. The app does not sell digital items."

**Ads**: No, the app has no ads.

**Target audience**: 18 and over only. Not designed for children.

**Content rating (IARC questionnaire)**: pick the category closest to a shopping / marketplace app (not a game, not news). Answer:
- Users can interact / communicate with each other: **Yes** (in-app chat)
- Users can share user-generated content: **Yes** (item photos and text) — with reporting and blocking
- Shares user's location with other users: **No** (only the area name the lister chooses)
- Digital purchases: **No** (while paid plans are off)
- Violence, sexual content, gambling, drugs: **No**

**Financial features declaration**: the app does not move or hold money. It only opens the user's UPI app with
the lister's UPI ID and amount. Choose "My app doesn't provide any financial features", and say so in the
reviewer note above. If Google asks again, the answer is the same: no wallet, no lending, no payment processing.

**Data safety** (all data is encrypted in transit: Yes. Users can ask for deletion: Yes, give the `/delete-account` link):

| Play data type | Collected | Shared | Optional | Why (Play purposes) |
|---|---|---|---|---|
| Name | Yes | No | No | App functionality, Account management |
| Phone number | Yes | No | No | Account management, App functionality, Fraud prevention |
| User IDs (account id) | Yes | No | No | Account management |
| Approximate location | Yes (processed ephemerally, not stored) | No | Yes | App functionality |
| Photos | Yes | No | No (item photos) | App functionality |
| Other financial info (lister's UPI ID, UPI reference numbers typed by renters) | Yes | No | Yes | App functionality |
| Purchase history (plan and boost payments) | Yes | No | Yes | App functionality, Account management |
| Other in-app messages (chat) | Yes | No | Yes | App functionality |
| App interactions, In-app search history | Yes | No | No | Analytics, Fraud prevention, App functionality |
| Device or other IDs (app device id, push token) | Yes | No | No | App functionality, Fraud prevention |

Passwords: Play has no data type for them. They are stored only as argon2id hashes and are never shared; nothing extra to declare.
| Files and docs (ID photo for the verified badge) | Yes | No | Yes | Fraud prevention |

"Shared" means sent to a third party for its own use. Service providers working for us (Firebase, MSG91,
hosting) do not count as sharing in Play's form. Showing a lister's first name or area to other users is part
of the app's function.

## 4. What the owner must do

1. **Company details** (admin → Settings): company legal name, address, support email and WhatsApp,
   grievance officer name, email and address. These appear on the policy, terms, agreement and receipt.
2. **Package name**: decide before the first upload; it can never change after. Now `in.rentnook.app`.
   If you want `in.quickett.app`, say so before building the release.
3. **Upload key**: create the keystore, put `android/key.properties` and the `.jks` file on the build
   machine only (both are git-ignored), keep a copy in the password manager. Turn on Play App Signing.
4. **Server env (production)**: `ANDROID_PACKAGE`, `ANDROID_CERT_SHA256` (both the upload key and the Play
   signing key fingerprints, from Play Console → App integrity), `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`
   (DLT-approved), `TRUECALLER_CLIENT_ID`, Firebase keys, `REVIEW_LOGIN_PHONE` and `REVIEW_LOGIN_CODE`
   (6 random digits; use a number nobody else owns, for example a company SIM).
5. **Firebase**: add `google-services.json` for the production app id at build time; turn on App Check with
   Play Integrity.
6. **Store listing**: real screenshots from the app, short and full description without claims like "safest"
   or "No. 1", app icon 512 px, feature graphic 1024×500, privacy policy URL `https://<your domain>/privacy`.
7. **Testing**: personal developer account → closed test with 12+ testers for 14 days before production.
   Organization account → not needed, but run an internal test anyway and check the pre-launch report has no crashes.
8. **After approval**: clear `REVIEW_LOGIN_PHONE` and `REVIEW_LOGIN_CODE`, or keep them only while a review is
   running (each update is reviewed again, so many teams keep a dedicated SIM).
