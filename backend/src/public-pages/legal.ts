// Privacy Policy and Terms. Draft text written for review by the company
// before launch (P4-03). Company name, grievance officer and dates come from
// admin settings so they can be corrected without a deploy.

import { esc } from './html.ts';

export interface LegalVars {
  company: string;
  address: string;
  grievanceName: string;
  grievanceEmail: string;
  grievanceAddress: string;
  supportEmail: string | null;
  effectiveDate: string;
  privacyVersion: string;
  termsVersion: string;
  deleteUrl: string;
}

export function privacyHtml(v: LegalVars) {
  return `
<h1>Privacy Policy</h1>
<p class="muted">Version ${esc(v.privacyVersion)} · effective ${esc(v.effectiveDate)}</p>

<p>This policy explains what ${esc(v.company)} ("Quickett", "we") collects when you use the Quickett app and website,
why we need it, how long we keep it and how you can control it. We follow the Digital Personal Data Protection Act,
2023 and the DPDP Rules, 2025.</p>

<h2>1. What we collect</h2>
<table>
<tr><th>Data</th><th>Why</th><th>Who can see it</th></tr>
<tr><td>Mobile number</td><td>Your sign-in name. We check it is yours with an OTP (by SMS, or by Truecaller's number check if your phone offers it) when you sign up or reset your password. Also used to let people reach you on WhatsApp about your item</td><td>Only a signed-in person who taps "Chat on WhatsApp" on your item. It is never shown in lists or search.</td></tr>
<tr><td>Password</td><td>To sign you in with your mobile number. We keep only a one-way scrambled form (an argon2id hash), never the password itself, so nobody at Quickett can read it. Wrong tries are counted for 24 hours to lock out guessing</td><td>Nobody. It is never shown, sent to anyone or written to logs</td></tr>
<tr><td>Name</td><td>Shown on your items (first name only)</td><td>Everyone using the app</td></tr>
<tr><td>City and area</td><td>To show items near you and to place your items</td><td>Area name is shown on your items</td></tr>
<tr><td>Approximate location (optional)</td><td>Only when you tap "Near me", to sort by distance. Rounded to about 500 m and not stored.</td><td>No one</td></tr>
<tr><td>Item photos and text</td><td>To show your items</td><td>Everyone. Location data inside photos (EXIF/GPS) is removed when you upload.</td></tr>
<tr><td>Payment proof (UTR number, optional screenshot)</td><td>To check your plan payment against our bank statement</td><td>Our admin team only</td></tr>
<tr><td>ID photo (optional)</td><td>Only if you ask for the verified badge</td><td>Our Super admin only</td></tr>
<tr><td>Device data (push token, an app-specific device id)</td><td>To send notifications and to stop misuse of free offers</td><td>No one</td></tr>
<tr><td>Error reports from our servers and usage counts</td><td>To fix bugs and to see which searches find nothing. Personal data is removed from error reports.</td><td>Our team, in aggregate</td></tr>
<tr><td>What you do in the app: sign-ins, searches, items you open or save, who you start a chat with and about which item, booking requests, reports</td><td>To help you when you contact support, to stop scams and misuse, and to understand what people look for</td><td>Our admin team. Numbers typed into search are removed before saving.</td></tr>
<tr><td>Rental photos and notes: the lister's handover and return photos, the renter's photos after handover, and photos added to a reported problem (with the time they were added)</td><td>A shared record of the item's condition, so damage or loss can be settled fairly</td><td>Only the two people in the rental. If one of them reports a problem, our admin team. The record may be shared with the police, a court or a lawyer when the law allows (Terms, section 5).</td></tr>
<tr><td>Search alerts you save (city, category, words, highest rent)</td><td>To tell you when a matching item is listed</td><td>No one. Numbers typed into the words are removed before saving.</td></tr>
<tr><td>Your UPI ID and the name on it (listers, optional)</td><td>So renters can pay you rent from their own UPI app</td><td>Renters in your confirmed bookings, on the pay screen. Our admin team sees it partly hidden (for example ra****@okaxis). We refuse UPI IDs that contain a mobile number.</td></tr>
<tr><td>Rent and deposit records: amount, cash or UPI, the UPI reference number (UTR) the renter types, and when it was marked paid and received</td><td>So both people know what is paid, and to make the rental receipt</td><td>Only the two people in the rental. If one of them reports a problem, our admin team, who see only the last 4 digits of the UTR.</td></tr>
<tr><td>Rental agreement record: item, dates, rent, deposit, both people's names and city, the agreement version, the time the renter agreed, and a fingerprint of the text</td><td>A record of what both people agreed when the booking was confirmed</td><td>Only the two people in the rental, and anyone they choose to share the PDF with. Our admin team if a problem is reported. It may be shared as in Terms section 5. Phone numbers are never put in the agreement or receipt.</td></tr>
<tr><td>Trust level and earnings, worked out from data above: ID badge, rentals completed, ratings, reply rate, member since, and rent you marked as received</td><td>To show renters how trusted a lister is, and to show listers what they earned</td><td>The trust level and its facts are shown on your items and shop. Your earnings are shown only to you.</td></tr>
<tr><td>Pickup point for a rental: the place the lister writes (gate, landmark, shop) and, only if the lister taps "Use where I am", an exact map pin</td><td>So the renter knows where to collect the item</td><td>Only the renter in that rental, and only while the booking is confirmed or the item is out. It is deleted as soon as the rental is returned, cancelled or declined, or either person deletes their account. Our admin team cannot see it. Phone numbers are refused in it. If the renter taps "Open in Maps", the pin is handed to their maps app.</td></tr>
<tr><td>Days a lister closes on an item (dates only, no reason asked)</td><td>So renters cannot ask for days the item is not available</td><td>Everyone sees those days as "not available" on the item's calendar, without any reason or detail. Booked days are shown the same way, without who booked them.</td></tr>
<tr><td>Chat messages</td><td>So the two of you can talk about an item</td><td>Only the two people in the chat. If one of you reports the other, our Super admin may read that chat to check the report; each time is recorded with the reason.</td></tr>
</table>
<p>We do <strong>not</strong> collect Aadhaar or PAN numbers, date of birth, bank account or card numbers, UPI PINs,
contacts, SMS or call logs. Rent is paid in your own UPI app or in cash; Quickett never receives, holds or sees that money,
your bank balance or your PIN.
Search counts for insights are kept without your user id; your own search history is kept with your account for 180 days (section 5).</p>

<h2>2. Consent</h2>
<p>When you sign up you tick a box agreeing to this policy. We store the version and time of that consent. You can
withdraw consent at any time by deleting your account (section 6). If we change this policy in a way that matters, the
app will ask you to accept the new version.</p>

<h2>3. Sharing</h2>
<p>We do not sell personal data and we do not show ads. We use a few service providers who process data for us under contract:</p>
<ul class="plain">
<li>Google Firebase: notifications and app integrity checks.</li>
<li>MSG91: sends the OTP by SMS when you sign up or reset your password (gets your mobile number only).</li>
<li>Truecaller: only on phones where Truecaller offers its number check. Truecaller confirms your number and shares it with us. We do not take your Truecaller name or photo. Truecaller's own privacy policy applies to what you share with them.</li>
<li>Our cloud hosting and storage provider in India, and an error-tracking service (with personal data removed).</li>
</ul>
<p>When you tap Pay, Share on WhatsApp or Open, the app hands over to your UPI app, WhatsApp or browser. What you do
there is covered by that app's own policy; we only pass the amount, the UPI ID and a short note, or the document link.
We share data with authorities only when Indian law requires it.</p>

<h2>4. Where and how we keep data</h2>
<p>Data is stored on servers in India. Connections use HTTPS. Payment proofs and ID photos are stored in a separate
private storage area and are opened only through short-lived links. Rental agreement and receipt PDFs are made only
for the two people in the rental, through links that stop working after 10 minutes. Every admin action is recorded in an audit log.
Passwords are stored only as argon2id hashes. After 5 wrong passwords an account is locked for a while; a new password by OTP
signs out every other phone, and we send you a notice whenever your password changes.</p>

<h2>5. How long we keep it</h2>
<table>
<tr><th>Data</th><th>Kept for</th></tr>
<tr><td>Account and items</td><td>Until you delete your account (deletion completes within 7 days)</td></tr>
<tr><td>Payment records</td><td>As long as tax law requires, without your name or number after account deletion</td></tr>
<tr><td>Payment screenshots</td><td>180 days after the payment is checked</td></tr>
<tr><td>ID photos</td><td>30 days after the badge decision</td></tr>
<tr><td>Security and access logs</td><td>1 year</td></tr>
<tr><td>Password hash</td><td>Replaced when you change your password; removed when your account is deleted</td></tr>
<tr><td>Wrong password count</td><td>24 hours</td></tr>
<tr><td>Search logs (no user id)</td><td>12 months</td></tr>
<tr><td>Your app activity (sign-ins, searches, items opened, chats started)</td><td>180 days, or until you delete your account</td></tr>
<tr><td>Rental photos and notes</td><td>90 days after the rental ends; longer only while a reported problem is still open</td></tr>
<tr><td>Your UPI ID for rent</td><td>Until you remove it (Profile → UPI for rent) or delete your account</td></tr>
<tr><td>Rent and deposit records, rental agreements and receipts</td><td>Kept with the rental so either person can show what was agreed and paid. When you delete your account your name is removed from them</td></tr>
<tr><td>Pickup point</td><td>Until the rental is returned, cancelled or declined, or either account is deleted</td></tr>
<tr><td>Closed days on an item</td><td>Until the days pass, you open them again, or the item or your account is deleted</td></tr>
<tr><td>Search alerts</td><td>90 days, or until you delete the alert or your account</td></tr>
<tr><td>Backups</td><td>30 days rolling</td></tr>
</table>

<h2>6. Your rights</h2>
<ul class="plain">
<li>See and correct your name, city and language in the app (Profile).</li>
<li>Delete your account from the app (Profile → Delete my account) or on the web at
<a href="${esc(v.deleteUrl)}">${esc(v.deleteUrl)}</a>. Your items are hidden at once and the rest is removed within 7 days.</li>
<li>Ask us what data we hold about you, or raise a complaint, by writing to the Grievance Officer below.</li>
<li>You may nominate another person to exercise these rights for you in case of death or incapacity, by writing to us.</li>
</ul>

<h2>7. Children</h2>
<p>Quickett is for people aged 18 and above. We do not knowingly allow accounts for anyone younger.</p>

<h2>8. If something goes wrong</h2>
<p>If we find a breach that affects your data we will tell you without delay and inform the Data Protection Board of
India as the law requires.</p>

<h2>9. Grievance Officer</h2>
<p>${esc(v.grievanceName)}<br>
Email: <a href="mailto:${esc(v.grievanceEmail)}">${esc(v.grievanceEmail)}</a><br>
${esc(v.grievanceAddress)}</p>
<p>We acknowledge complaints within 48 hours and reply within the time allowed by law.</p>

<h2>10. Contact</h2>
<p>${esc(v.company)}, ${esc(v.address)}${v.supportEmail ? ` · <a href="mailto:${esc(v.supportEmail)}">${esc(v.supportEmail)}</a>` : ''}</p>

<h3>Changes to this policy</h3>
<ul class="plain"><li>2026-12: added the pickup point of a rental (seen only by the renter, deleted when the rental ends) and days a lister closes on an item.</li><li>2026-12: added sign-in with mobile number and password (only a hash is kept), and OTP for sign-up and password reset.</li><li>2026-12: added rent payments in the app (UPI ID for rent, rent and deposit records, agreements and receipts), trust level and earnings, Truecaller and SMS providers.</li><li>2026-12: added app activity (kept 180 days), when reported chats can be read, rental condition photos (kept 90 days after the rental) and search alerts.</li><li>2026-11: first version.</li></ul>
`;
}

export function termsHtml(v: LegalVars) {
  return `
<h1>Terms of Use</h1>
<p class="muted">Version ${esc(v.termsVersion)} · effective ${esc(v.effectiveDate)}</p>

<p>These terms are an agreement between you and ${esc(v.company)} ("Quickett", "we") for using the Quickett app and
website. By creating an account you accept them.</p>

<h2>1. What Quickett is</h2>
<p>Quickett is a listing service. People who want to give things on rent ("listers") post them; people looking for
things ("seekers", also called renters) find them and talk to the lister in the app chat or on WhatsApp. <strong>Quickett is not a party to any rental.</strong>
We do not own, inspect, deliver or insure items, and we do not hold deposits (section 5). Rent, deposit, dates and condition are
agreed directly between the two people.</p>

<h2>2. Your account</h2>
<ul class="plain">
<li>You must be 18 or older and use your own Indian mobile number. One number, one account.</li>
<li>You sign in with your mobile number and a password you choose. Keep the password secret, do not use it for other apps, and never share it or an OTP with anyone. Quickett staff will never ask for either.</li>
<li>You are responsible for what happens under your account. If you think someone knows your password, change it at once (Profile → Change password, or "Forgot password?" on the sign-in screen) and tell us.</li>
<li>We may suspend or block accounts that break these terms, receive repeated genuine reports, or try to misuse offers.</li>
</ul>

<h2>3. Rules for listings</h2>
<ul class="plain">
<li>List only items you own or are allowed to rent out, with real photos and honest descriptions.</li>
<li>Do not put phone numbers, links or email addresses in the title or description. The app removes them.</li>
<li>These items are not allowed: weapons, drugs, medicines, alcohol, adult items, animals, fake or stolen goods,
government ID documents, and anything illegal in India.</li>
<li>We may review, hide or remove any listing. Items with several reports from different people are hidden until we check them.</li>
</ul>

<h2>4. Plans and payments</h2>
<ul class="plain">
<li>Searching and contacting listers is free. Listers need an active plan for their items to be visible. Free and trial
plans are shown in the app; paid plans and paid boosts are offered only when they are shown in the app.</li>
<li>Plans are paid by UPI directly to the company's UPI ID shown in the app. You then enter the UTR number so we can
match the payment with our bank statement. A plan starts when we confirm the payment.</li>
<li>Plan price, duration and item limit are shown before you pay. Changes to a plan never affect a plan you have
already bought.</li>
<li>If you buy a plan while one is running, the new plan starts when the current one ends. A bigger plan starts
immediately and your remaining days are added at the end.</li>
<li>When a plan ends your items are hidden (not deleted) and come back when you renew.</li>
<li><strong>Refunds:</strong> payments are not refundable once confirmed, except where we decide otherwise in a
specific case or where the law requires it. Payments we cannot match are rejected and you can submit again.</li>
<li>Free and trial offers are limited to once per person and phone. Using several accounts to get more is not allowed.</li>
<li>Boosts place an item in the Sponsored row for the days you choose. The number of sponsored items per city is
limited, so a boost may wait in a queue before it starts.</li>
</ul>

<h2>5. Rentals: agreement, payment, condition, deposit and damage</h2>
<ul class="plain">
<li><strong>Rental agreement.</strong> A booking is confirmed only when the renter reads and accepts the rental agreement
in the app. The agreement is between the lister and the renter; Quickett is not a party to it. The words agreed are saved
with the booking and do not change later.</li>
<li><strong>Paying rent.</strong> The renter pays the lister directly, by UPI from their own UPI app or in cash. Quickett
does not collect, hold, refund or charge a fee on this money. The renter can mark a UPI payment as paid; the payment counts
only when the lister marks it as received. The lister must mark money as received only when it has really reached them.</li>
<li><strong>Rental receipt.</strong> When the lister marks the rent as received, the app makes a rental receipt for both people.
It records a payment between them; it is not a tax invoice from Quickett.</li>
<li><strong>Security deposit.</strong> Every item has a refundable security deposit set by the lister and shown on the
item page. The renter gives it to the lister at handover, and the lister gives it back in full when the item comes
back in the same condition. The deposit is paid and returned directly between the two people; Quickett does not hold it.</li>
<li><strong>Photos are the record of condition.</strong> At handover the lister takes at least two photos of the item
in the app, and the renter can add their own within 48 hours. At return the lister records the condition with photos.
These time-stamped photos are the record both people agree to rely on.</li>
<li><strong>Pickup point and closed days.</strong> After a booking is confirmed the lister can share where to collect the item.
Meet in a public or well-known place where you can. A lister may close days when the item is not available; closed days cannot
be booked, but closing days does not cancel a booking that is already confirmed.</li>
<li><strong>Return it as you got it.</strong> The renter must return the item on the agreed date, in the same condition
as in the handover photos, apart from normal wear from careful use.</li>
<li><strong>Loss or damage.</strong> If the item comes back damaged, with parts missing, or does not come back, the renter
must pay the lister the reasonable cost of repair or, if it cannot be repaired, replacement. This may first be taken
from the deposit; the renter pays any amount above the deposit. The lister must show the damage with photos and,
when asked, a repair bill or quote.</li>
<li><strong>When the two people disagree.</strong> Either person can use "Report a problem" on the rental. Our team looks
at both people's photos, notes and the rental record and tells both people what it found. Quickett is not a court and
does not pay for losses, but this decision and the record can be shared with the police, a court or a lawyer when the
law allows.</li>
<li><strong>Not paying, not returning.</strong> A renter who keeps the item, refuses to pay for damage they caused, or does
not return a deposit that is owed may face legal action by the other person under Indian law, including a police
complaint for keeping goods that are not theirs. Quickett may block such accounts.</li>
</ul>

<h2>6. Safety</h2>
<p>Meet in a public place, check the item before paying, agree everything in writing in the app chat, and never pay an
advance to someone you have not met. Report anything suspicious from the item page.</p>

<h2>7. Liability</h2>
<p>We work to keep Quickett safe and available, but we provide it "as is". To the extent the law allows, Quickett is
not liable for any loss, damage, injury or dispute arising from a rental arranged through the app, including damage
to or loss of items and unreturned deposits (section 5 says how these are settled between the two people). Our total liability to you for anything else is limited to the amount
you paid us in the three months before the claim.</p>

<h2>8. Ending your account</h2>
<p>You can delete your account at any time from the app or at <a href="${esc(v.deleteUrl)}">${esc(v.deleteUrl)}</a>.
Any running plan ends with it and is not refunded.</p>

<h2>9. Law and disputes</h2>
<p>These terms are governed by the laws of India. Please write to our Grievance Officer first
(<a href="mailto:${esc(v.grievanceEmail)}">${esc(v.grievanceEmail)}</a>); most issues are settled that way.</p>

<h3>Changes to these terms</h3>
<ul class="plain"><li>2026-12: section 5 now covers the pickup point and days a lister closes.</li><li>2026-12: section 2 now covers signing in with a password.</li><li>2026-12: section 5 now covers the rental agreement, paying rent in the app and the rental receipt; section 4 explains that paid plans are offered only when shown in the app.</li><li>2026-12: section 5 added (deposit, condition photos, damage and loss).</li><li>2026-11: first version.</li></ul>
`;
}
