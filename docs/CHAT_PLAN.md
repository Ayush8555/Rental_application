# Phase 8: In-app chat

> Status: 8A built on 2 Dec 2026 (see docs/PROGRESS.md). Mobile numbers are
> refused outright instead of the "Share my number" button below.

Seekers and listers talk inside RentNook instead of WhatsApp. Messages,
"typing…", "seen" and the inbox all update live, with no refresh. Nobody's
phone number is shown unless they share it themselves.

Nothing here is built yet. Once this is agreed, it gets added to
`BUILD_PLAN.md` as Phase 8, and work starts card by card.

---

## 0. Decisions needed before starting

| # | Question | My suggestion | Why |
|---|---|---|---|
| D1 | Keep the WhatsApp button, or chat only? | **Both for now.** "Chat in app" is the main button and WhatsApp moves to a smaller secondary button. An admin setting `whatsappButton` (on/off) lets you turn WhatsApp off later without an app update. | People in India are used to WhatsApp. If we take it away on day one, listers may leave. We can switch it off once chat is used. |
| D2 | Photos in chat? | **Text only in 8A; photos in 8B.** | Photos need upload checks (size, type, re-encode, nudity/scam review) plus storage. Text first gets chat out sooner. |
| D3 | Who can chat? | **Any signed-in user can message a listing's owner. Only the owner and that user see the chat.** The lister doesn't need a plan to *reply*. | Seekers are free. If listers needed a plan to reply, chats would go unanswered and look broken. |
| D4 | How long are chats kept? | **180 days after the last message**, then deleted. Reported chats are kept until the report is closed + 90 days. | Less data held = less risk (DPDP). |
| D5 | Can admins read chats? | **Only chats that were reported**, only the messages around the report, and every view writes an AuditLog row. | Privacy. Staff must not browse private chats. |

---

## 1. What the user sees

### 1.1 Seeker (person renting)
1. Item page → **Chat in app** (primary teal button). WhatsApp moves below it as a text button if D1 keeps it.
2. If not signed in → the normal sign-in sheet, then back to the chat.
3. The first message box is pre-filled: "Hi, is *Canon 200D* available from *22 Nov* to *24 Nov*?" (editable).
4. The chat screen header shows the item photo, title and price, plus the owner's first name and a verified badge. Tapping the header opens the item.
5. Messages show as bubbles, with a time and ✓ sent / ✓✓ seen.
6. "Rahul is typing…" appears under the header while the other side types.
7. Quick replies above the keyboard: "Is it available?", "What's the final price?", "Where can I pick it up?".

### 1.2 Lister (person giving on rent)
1. A new **Chats** tab in the bottom bar (with an unread badge). It sits between Search and My items, so the nav becomes 6 items for listers; if that is too tight, Saved moves into Profile. Decide in UI review.
2. Inbox: one row per chat, showing the other person's name, item thumbnail, last message, time and unread count. Newest first. It updates live.
3. Same chat screen, plus quick replies: "Yes, available", "Booked on those dates", "Share your pickup time".
4. Optional **Share my number** button. It sends the lister's number in the chat only when the lister taps it, never automatically.
5. My items → each item shows "5 chats" (we already count WhatsApp taps; chat starts are counted the same way).

### 1.3 Both sides
- ⋮ menu in chat: **Block**, **Report**, **Delete chat for me**, **Mute**.
- A blocked user can't send. The blocker's side shows "You blocked this person"; the other side just sees messages not delivered (we don't tell them they're blocked).
- Safety strip on the first open of each chat: "Never pay advance before seeing the item. RentNook never asks for OTP."
- A message with a phone number, UPI ID, link or scam words → an orange warning under it for the *receiver* ("This message asks for payment outside the app. Be careful."). It is still delivered; we don't silently edit people's words.
- Offline: messages queue with a clock icon and send when the network is back. Pull-to-refresh is never needed.
- Hindi + English for all strings.

### 1.4 Notifications
- App in background or closed → FCM push: "Rahul: kal camera mil jayega?" (preview can be turned off in settings → "New message from Rahul").
- App open on that chat → no push and no sound; just the live message.
- App open elsewhere → an in-app banner at the top plus the badge on the Chats tab.
- Max 1 push per chat per 30 s (if many messages arrive together, they are grouped).

### 1.5 Admin panel
- **Chat reports** page (under Marketplace): who reported whom, reason, status.
- Open a report → see the 20 messages before and 5 after the reported message, read-only. A "Show more" button needs a reason and writes an AuditLog row.
- Actions: dismiss, warn user, block user (existing block flow), remove message (it then shows "removed by RentNook" to both).
- Dashboard: chats started today, median first-reply time, % of chats with a reply.
- Settings: `chatEnabled`, `whatsappButton`, `chatMaxPerDay` (new chats a user may start per day, default 20), `chatRetentionDays` (180).

---

## 2. How it works (technical)

### 2.1 Live connection
- **WebSocket** at `wss://api.<domain>/ws`, served by the same Fastify API (`@fastify/websocket`, explained in the PR as a new dependency).
- The app opens the socket after sign-in and when it comes to the foreground, and closes it after 30 s in the background (battery). Push covers background.
- Auth: the app first calls `POST /chat/ws-ticket` with its normal access token and gets a **one-time ticket** (random, 30 s life, stored in Redis). It connects with `?ticket=…`. The access token is never put in a URL (URLs end up in logs).
- On connect, the server checks the ticket, loads the user, rejects BLOCKED/DELETED users, and checks the Origin header for the web build.
- **Several API servers:** each server subscribes to Redis pub/sub channel `user:<id>`. A message is saved to Postgres first, then published, so any server holding the receiver's socket delivers it. Works with one server now and more later.
- Heartbeat ping every 25 s; a dead socket is dropped after 60 s. The app reconnects with backoff (1 s, 2 s, 5 s, 10 s, max 30 s).
- **Catch-up:** on reconnect, the app sends the last message id it has per chat; the server sends anything newer. So nothing is lost if the socket drops.

### 2.2 Socket events (all validated with Zod, strict; unknown → closed with error)
Client → server:
| event | data | notes |
|---|---|---|
| `send` | `{chatId, clientId, text}` | `clientId` = uuid made by the app, so a retry doesn't make a duplicate (unique index). Text 1–1000 chars. |
| `typing` | `{chatId}` | Sent at most every 3 s while typing. Not stored. |
| `seen` | `{chatId, messageId}` | Marks everything up to that message as seen. |
| `sync` | `{chats: [{chatId, afterId}]}` | Catch-up after reconnect, max 50 chats. |

Server → client:
| event | data |
|---|---|
| `message` | `{chatId, message}` (output schema, see 2.4) |
| `ack` | `{clientId, messageId, createdAt}` — your message was saved |
| `typing` | `{chatId}` — app shows "typing…" for 5 s unless refreshed |
| `seen` | `{chatId, messageId}` |
| `chat` | updated inbox row (unread count, last message) |
| `error` | `{code, message}` only |

### 2.3 REST endpoints (for first load, paging and actions)
| method + path | what | checks |
|---|---|---|
| `POST /chats` `{listingId}` | Start or reopen the chat for this item (one chat per seeker+listing). | Signed in; listing LIVE/RENTED_OUT; not your own listing; not blocked either way; `chatMaxPerDay`; rate limit. |
| `GET /chats?cursor=` | Inbox, 20 per page (max 50). | Only chats where you are a member. |
| `GET /chats/:id` | Chat header (item card, other person's public profile). | Member only, else 404 (not 403, so ids can't be probed). |
| `GET /chats/:id/messages?before=&limit=` | Older messages, max 50. | Member only. |
| `POST /chats/:id/messages` | Send (fallback when the socket is down). | Same as the socket `send`. |
| `POST /chats/:id/seen` | Fallback for seen. | Member only. |
| `POST /chats/:id/share-number` | Lister/seeker sends their own number as a system message. | Member only; once per chat; rate limited. |
| `POST /chats/:id/mute`, `DELETE /chats/:id` | Mute / delete for me (hidden on my side only). | Member only. |
| `POST /chats/:id/report` `{messageId?, reason, note?}` | Report. | Member only; one open report per reporter per chat. |
| `POST /chat/ws-ticket` | One-time socket ticket. | Signed in; 10/min. |
| Admin: `GET /admin/chat-reports`, `GET /admin/chat-reports/:id`, `POST /admin/chat-reports/:id/{dismiss,warn,remove-message}` | Moderation. | ADMIN role; every view and action → AuditLog. |

### 2.4 What we send back (allow-list)
- Message: `id, chatId, mine (bool), text, kind (TEXT|SYSTEM|NUMBER_SHARED|REMOVED), createdAt, seenAt, warn (bool)`. Never sender phone, device, IP or internal flags.
- Other person: `id, firstName, idVerified, memberSince, replyTime ("usually replies in 1 hour")`.
- Item card: `id, title, thumbnail, rentText, status`.

### 2.5 Data model (new Prisma tables)
```
Chat
  id uuid, listingId, seekerId, ownerId,
  lastMessageId?, lastMessageAt,
  seekerUnread int, ownerUnread int,
  seekerHiddenAt?, ownerHiddenAt?, seekerMutedUntil?, ownerMutedUntil?,
  status (OPEN | LOCKED)            -- LOCKED when admin acts or a user is blocked
  createdAt
  @@unique([listingId, seekerId])   -- one chat per item per seeker
  @@index([seekerId, lastMessageAt]), @@index([ownerId, lastMessageAt])

ChatMessage
  id uuid, chatId, senderId, clientId uuid,
  kind (TEXT | SYSTEM | NUMBER_SHARED | REMOVED),
  text (encrypted at rest, see 3.2), warn bool,
  createdAt, seenAt?, removedAt?, removedBy?
  @@unique([senderId, clientId])    -- no duplicates on retry
  @@index([chatId, createdAt])

ChatReport
  id, chatId, messageId?, reporterId, reason, note?, status,
  handledBy?, handledAt?, createdAt
  @@unique([chatId, reporterId, status]) where OPEN
```
- Unread counts are updated in the same transaction as the message insert.
- `Listing` gets `chatCount` (like `waClickCount`).
- Migration only adds tables and columns. Nothing existing changes.

### 2.6 Background jobs (BullMQ)
- `chat-push`: sends FCM pushes, grouped per chat per 30 s, skipped if the receiver is online on that chat.
- `chat-retention` (nightly): deletes chats whose last message is older than `chatRetentionDays`, unless there is an open report.
- `chat-reply-stats` (nightly): owner's "usually replies in …" from the median of their last 30 first replies.

### 2.7 App (Flutter)
- New files: `lib/chat/socket.dart` (connect, ticket, heartbeat, backoff, catch-up), `lib/chat/chat_state.dart` (Riverpod: inbox, per-chat messages, typing, queue), `lib/screens/chat.dart` (Inbox, ChatScreen), widgets `bubble.dart`, `chat_input.dart`.
- Package: `web_socket_channel` (official Dart package, explained in the PR).
- Messages are kept in memory per session, not saved on the phone. The server is the source of truth; nothing private is left on a lost phone. (If offline reading is wanted later, use encrypted local storage.)
- `FLAG_SECURE` is **not** set on chat (people screenshot chats to remember addresses; that's their choice).
- Deep link from push → `/chat/:id` (id validated as uuid, member check on the server).
- Uses only design tokens; bubbles: mine = teal with white text, theirs = white with a border, 18px radius.

---

## 3. Security (rules from CLAUDE.md applied to chat)

### 3.1 Access
- Every REST call and socket event checks that the user is a member of that chat **on the server**. A non-member gets 404.
- A blocked user can't start a chat, send, or see typing/seen from the blocker.
- BLOCKED/DELETED accounts have their sockets closed at once (published on Redis `kick:<userId>`).
- Admins can't use the user socket. Admin reading is only through the report pages.

### 3.2 Data
- Message text is encrypted at rest with AES-256-GCM (same helper as the TOTP secrets, separate key `CHAT_DATA_KEY` in env, dummy in `.env.example`). A database dump alone doesn't show chats.
- Message text is **never logged**: the logger redacts `text` everywhere, and socket frames aren't logged.
- Push preview can be turned off. The push payload has only the chat id and a short preview; no phone numbers.
- On account delete: messages become "Deleted user", and the text is removed after 30 days (already the account-delete rule).

### 3.3 Abuse
| Threat | Fix |
|---|---|
| Spam to many listers | `chatMaxPerDay` new chats, 30 messages/min per user, 5/s burst, Redis rate limits on socket events too. |
| Flooding one person | 10 messages in a row with no reply → "Wait for a reply" (sender side). |
| Scam ("send advance", UPI, OTP) | Existing `scamHits` filter → `warn` flag + receiver warning; 3 warned messages in a day → user goes into the admin review queue. |
| Harvesting numbers | Numbers only appear through Share my number (a deliberate tap); typed numbers trigger the warning. |
| Fake typing/seen to annoy | Typing is throttled server-side to 1 per 3 s per chat; seen only moves forward. |
| Huge or odd messages | Max 1000 chars, control characters stripped, plain text only (no HTML/markdown rendering) in app and admin. |
| Socket used for DoS | Max 3 sockets per user, 1 KB max frame, closed after 5 invalid frames, connection rate limit per IP. |
| Ticket theft | One-time, 30 s, bound to the user id, deleted on use. |
| Replay / duplicates | `clientId` unique index. |

### 3.4 Tests (all against real Postgres + Redis, as now)
- User A can't read, send to, mark seen, report or delete user B's chat (REST and socket) → 404.
- Blocked user can't send; blocker doesn't get typing.
- Same `clientId` twice → one message.
- Ticket works once only, expires after 30 s.
- Rate limits trigger on REST and socket.
- Messages are stored encrypted (raw DB row ≠ text).
- No phone numbers or text in logs (log capture test).
- Admin without a report can't open a chat; every admin view writes AuditLog.
- Two API instances: message sent on instance 1 reaches a socket on instance 2 (Redis pub/sub test).
- Reconnect catch-up returns exactly the missed messages.
- Retention job deletes old chats and keeps reported ones.
- Flutter widget tests: bubble labels for TalkBack, typing indicator, queued message state, Hindi strings.

---

## 4. Work cards

**Phase 8A — Text chat (main work)**

| ID | Card | Done when |
|---|---|---|
| P8-01 | Schema + migration (Chat, ChatMessage, ChatReport, Listing.chatCount, settings keys) | Migration runs on a copy of prod data; seed adds 3 demo chats. |
| P8-02 | Chat REST API (2.3, user part) | Endpoints + ownership tests pass. |
| P8-03 | WebSocket server: ticket, auth, heartbeat, events, Redis pub/sub, kick | Two-instance test passes; invalid frames rejected. |
| P8-04 | Encryption at rest + log redaction | Raw-row and log tests pass. |
| P8-05 | Safety: scam warning, rate limits, flood rule, block integration | Abuse tests in 3.3 pass. |
| P8-06 | Push for messages (grouping, skip when online, preview setting) | Works with the `log` provider locally; FCM on staging. |
| P8-07 | App: socket client, state, offline queue, catch-up | Kill network mid-chat → messages arrive after reconnect, no duplicates. |
| P8-08 | App: Inbox + Chat screens, Chats tab, badge, item page button, quick replies, Hindi | UI review (BUILD_PLAN 10) passes; screenshots in the PR. |
| P8-09 | App: block, report, mute, delete for me, share my number | Each action tested on two devices/emulators. |
| P8-10 | Admin: chat reports page, read window, actions, audit | Audit rows checked in tests. |
| P8-11 | Admin: dashboard numbers + settings (chatEnabled, whatsappButton, limits, retention) | Turning `chatEnabled` off hides the button in the app without an update. |
| P8-12 | Retention + reply-time jobs | Job tests pass. |
| P8-13 | Privacy policy + Help text updated (what we store, how long, who can see) | Text reviewed by you. |
| P8-14 | Security review (BUILD_PLAN 7.4) + load test (500 open sockets, 50 msg/s on one small server) | No open findings; p95 delivery < 500 ms. |

**Phase 8B — later, after 8A is live**
- Photos in chat (same upload pipeline as listings: type sniffing, re-encode to WebP, 5 MB max, strip location).
- "Booking card" in chat: dates + agreed price, both tap Confirm (no payment, just a record).
- Read receipts on/off setting per user.
- Auto-translate Hindi ↔ English (needs a translation API → cost decision).

---

## 5. What is needed outside code
- **Server:** nothing new. The same API + Redis. Caddy already passes WebSockets; we add a longer idle timeout for `/ws`.
- **Firebase:** already in the plan (for OTP and push). Chat push needs the FCM part working on staging.
- **Env:** `CHAT_DATA_KEY` (32-byte random, per environment).
- **Cost:** nothing extra at this size. Each open socket is a few KB of memory; 1,000 online users fits on the current server.

## 6. Time estimate
- 8A: about 2–3 weeks of build + testing (backend 1 week, app 1 week, admin + security review + fixes ~3–5 days).
- 8B: about 1 week per item.

## 7. Risks
- **Listers keep using WhatsApp anyway.** Fine. The chat still gives seekers a safe first contact, and the numbers show whether chat gets used.
- **Battery / data on cheap phones.** Socket only while the app is open; push otherwise.
- **Moderation load.** Only reported chats reach staff, and the scam warning does most of the work automatically.
- **Legal (IT Rules 2021 / DPDP).** The grievance officer flow already exists; chat reports must be answered within the same time limits. The privacy policy must say chats are stored and for how long (P8-13).
