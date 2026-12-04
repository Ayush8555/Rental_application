import type { Db } from './db.ts';
import type { Push } from './push.ts';

type Lang = 'en' | 'hi';
type Vars = Record<string, string | number>;

// Short, plain wording. Push bodies never carry phone numbers, UTRs or amounts
// beyond what the user already knows; details are in the app.
const templates: Record<string, Record<Lang, { title: string; body: string }>> = {
  PAYMENT_APPROVED: {
    en: { title: 'Payment confirmed', body: 'Your {what} is active now. Thanks!' },
    hi: { title: 'पेमेंट कन्फ़र्म हो गया', body: 'आपका {what} अब चालू है। धन्यवाद!' },
  },
  PAYMENT_REJECTED: {
    en: { title: 'We could not confirm your payment', body: '{reason}. Open the app to submit again.' },
    hi: { title: 'पेमेंट कन्फ़र्म नहीं हो पाया', body: '{reason}। दोबारा भेजने के लिए ऐप खोलें।' },
  },
  PLAN_ACTIVATED: {
    en: { title: 'Plan active', body: '{plan} is active till {date}.' },
    hi: { title: 'प्लान चालू', body: '{plan} {date} तक चालू है।' },
  },
  PLAN_PENDING_APPROVAL: {
    en: { title: 'Request received', body: 'We will activate {plan} after a quick check.' },
    hi: { title: 'रिक्वेस्ट मिल गई', body: 'जांच के बाद {plan} चालू कर दिया जाएगा।' },
  },
  PLAN_EXPIRING: {
    en: { title: 'Plan ends in {days} day(s)', body: 'Renew {plan} to keep your items live.' },
    hi: { title: 'प्लान {days} दिन में ख़त्म होगा', body: 'सामान चालू रखने के लिए {plan} रिन्यू करें।' },
  },
  PLAN_EXPIRED: {
    en: { title: 'Your plan has ended', body: 'Your items are hidden for now. Renew to show them again.' },
    hi: { title: 'आपका प्लान ख़त्म हो गया', body: 'आपका सामान अभी छिपा है। दोबारा दिखाने के लिए रिन्यू करें।' },
  },
  LISTING_APPROVED: {
    en: { title: 'Item is live', body: '"{title}" can now be seen by people in your city.' },
    hi: { title: 'सामान लाइव है', body: '"{title}" अब आपके शहर में दिख रहा है।' },
  },
  LISTING_REJECTED: {
    en: { title: 'Item needs changes', body: '"{title}": {reason}' },
    hi: { title: 'सामान में बदलाव ज़रूरी है', body: '"{title}": {reason}' },
  },
  LISTING_HIDDEN: {
    en: { title: 'Item hidden', body: '"{title}" is hidden while we take a look.' },
    hi: { title: 'सामान छिपाया गया', body: 'जांच पूरी होने तक "{title}" छिपा रहेगा।' },
  },
  BOOST_STARTED: {
    en: { title: 'Boost started', body: '"{title}" is in the Sponsored row till {date}.' },
    hi: { title: 'बूस्ट शुरू', body: '"{title}" {date} तक स्पॉन्सर्ड में दिखेगा।' },
  },
  CITY_OPENED: {
    en: { title: '{city} is open', body: 'Quickett is now live in {city}. Take a look around.' },
    hi: { title: '{city} शुरू हो गया', body: 'Quickett अब {city} में चालू है।' },
  },
  ITEM_REQUEST: {
    en: { title: 'Someone needs: {text}', body: 'A person near you is looking for this in {category}.' },
    hi: { title: 'किसी को चाहिए: {text}', body: '{category} में आपके पास कोई यह ढूंढ रहा है।' },
  },
  REFERRAL_REWARD: {
    en: { title: 'You earned {days} free days', body: 'Your friend joined and bought a plan. Days added.' },
    hi: { title: 'आपको {days} दिन मुफ़्त मिले', body: 'आपके दोस्त ने प्लान लिया। दिन जोड़ दिए गए।' },
  },
  ID_APPROVED: {
    en: { title: 'You are verified', body: 'The verified mark now shows on your items.' },
    hi: { title: 'आप वेरिफ़ाइड हैं', body: 'अब आपके सामान पर वेरिफ़ाइड निशान दिखेगा।' },
  },
  ID_REJECTED: {
    en: { title: 'ID not verified', body: '{reason}. You can try again.' },
    hi: { title: 'ID वेरिफ़ाई नहीं हुई', body: '{reason}। आप फिर से कोशिश कर सकते हैं।' },
  },
  RENTAL_PROPOSED: {
    en: { title: '{name} sent rental dates', body: '{item}: {dates}. Open the chat to confirm.' },
    hi: { title: '{name} ने किराये की तारीख़ें भेजीं', body: '{item}: {dates}। पक्का करने के लिए चैट खोलें।' },
  },
  RENTAL_CONFIRMED: {
    en: { title: 'Rental confirmed', body: '{name} confirmed {item} for {dates}.' },
    hi: { title: 'किराया पक्का', body: '{name} ने {item} {dates} के लिए पक्का किया।' },
  },
  RENTAL_DECLINED: {
    en: { title: 'Dates not accepted', body: '{name} did not accept the dates for {item}.' },
    hi: { title: 'तारीख़ें मंज़ूर नहीं', body: '{name} ने {item} की तारीख़ें मंज़ूर नहीं कीं।' },
  },
  RENTAL_CANCELLED: {
    en: { title: 'Rental cancelled', body: '{name} cancelled the rental of {item}.' },
    hi: { title: 'किराया रद्द', body: '{name} ने {item} का किराया रद्द किया।' },
  },
  RENTAL_PICKUP_SET: {
    en: { title: 'Pickup point shared', body: '{name} shared where to collect {item}. Open the rental to see it.' },
    hi: { title: 'लेने की जगह बताई गई', body: '{name} ने {item} लेने की जगह बताई है। देखने के लिए किराया खोलें।' },
  },
  RENTAL_HANDED: {
    en: { title: 'Item handed over', body: '{item} is with you now. Return it by {date}.' },
    hi: { title: 'सामान मिल गया', body: '{item} अब आपके पास है। {date} तक लौटाएं।' },
  },
  RENTAL_RETURNED: {
    en: { title: 'Rental finished', body: 'How was it? Rate your rental of {item}.' },
    hi: { title: 'किराया पूरा', body: 'कैसा रहा? {item} के किराये को रेटिंग दें।' },
  },
  REMIND_START: {
    en: { title: 'Rental starts tomorrow', body: '{item} with {name}, from tomorrow.' },
    hi: { title: 'किराया कल से', body: '{item}, {name} के साथ, कल से।' },
  },
  REMIND_RETURN: {
    en: { title: 'Return day today', body: '{item} goes back to {name} today.' },
    hi: { title: 'आज लौटाने का दिन', body: '{item} आज {name} को लौटाना है।' },
  },
  REMIND_RETURN_EVE: {
    en: { title: 'Return due tomorrow', body: '{item} goes back to {name} tomorrow.' },
    hi: { title: 'कल लौटाना है', body: '{item} कल {name} को लौटाना है।' },
  },
  REMIND_LATE: {
    en: { title: 'Return is {days} day(s) late', body: '{item} was due back on {date}. Please sort it out in the chat.' },
    hi: { title: 'लौटाने में {days} दिन की देर', body: '{item} {date} को लौटाना था। कृपया चैट में बात कर लें।' },
  },
  RENTAL_CHECK_PROBLEM: {
    en: { title: 'Problem reported at handover', body: '{name} says {item} is not as shown. Open the rental to see the photos.' },
    hi: { title: 'सामान लेते समय दिक्कत', body: '{name} का कहना है कि {item} जैसा दिखाया था वैसा नहीं है। फ़ोटो देखने के लिए रेंटल खोलें।' },
  },
  RENTAL_ISSUE_RAISED: {
    en: { title: 'A problem was reported', body: '{name} reported a problem with the rental of {item}. Our team will look at it.' },
    hi: { title: 'एक दिक्कत बताई गई', body: '{name} ने {item} के किराये में दिक्कत बताई है। हमारी टीम इसे देखेगी।' },
  },
  RENTAL_ISSUE_RESOLVED: {
    en: { title: 'Update on your report', body: 'Our team has looked at the problem with {item}: {note}' },
    hi: { title: 'आपकी शिकायत पर अपडेट', body: 'हमारी टीम ने {item} की दिक्कत देखी: {note}' },
  },
  PAYMENT_CLAIMED: {
    en: { title: 'Check your UPI app', body: '{name} says they paid {amount} {what} for {item} by UPI. Check that it reached you, then confirm in the chat.' },
    hi: { title: 'अपना UPI ऐप देखें', body: '{name} ने बताया कि {item} के लिए {amount} UPI से भेजे हैं। पैसा आया या नहीं, देखकर चैट में पक्का करें।' },
  },
  RENT_RECEIVED: {
    en: { title: 'Rent received', body: '{name} confirmed your {amount} rent for {item}. Your receipt is ready in the chat.' },
    hi: { title: 'किराया मिल गया', body: '{name} ने {item} का {amount} किराया मिलना पक्का किया। रसीद चैट में है।' },
  },
  DEPOSIT_RECEIVED: {
    en: { title: 'Deposit received', body: '{name} confirmed your {amount} deposit for {item}. It comes back when you return the item.' },
    hi: { title: 'डिपॉज़िट मिल गया', body: '{name} ने {item} का {amount} डिपॉज़िट मिलना पक्का किया। सामान लौटाने पर वापस मिलेगा।' },
  },
  PAYMENT_NOT_RECEIVED: {
    en: { title: 'Payment not received', body: '{name} has not received the {what} for {item} yet. Check your UPI app and try again, or pay in cash.' },
    hi: { title: 'पैसा नहीं मिला', body: '{name} को {item} का पैसा अभी नहीं मिला। अपना UPI ऐप देखें और दोबारा भेजें, या नकद दें।' },
  },
  ALERT_MATCH: {
    en: { title: 'Found one for you', body: '"{title}" is now on rent in your city.' },
    hi: { title: 'आपके लिए मिल गया', body: '"{title}" अब आपके शहर में किराये पर है।' },
  },
  REMIND_REVIEW: {
    en: { title: 'Rate your rental', body: 'A quick rating for {name} helps the next person.' },
    hi: { title: 'रेटिंग दें', body: '{name} के लिए एक छोटी रेटिंग अगले व्यक्ति की मदद करती है।' },
  },
  PASSWORD_CHANGED: {
    en: { title: 'Your password was changed', body: 'If this was not you, tap "Forgot password" on the sign-in screen now and contact support.' },
    hi: { title: 'आपका पासवर्ड बदला गया', body: 'अगर यह आपने नहीं किया, तो साइन-इन स्क्रीन पर "पासवर्ड भूल गए" दबाएं और सपोर्ट से संपर्क करें।' },
  },
  ACCOUNT_DELETED: {
    en: { title: 'Account deletion started', body: 'Your items are hidden. Deletion finishes within 7 days.' },
    hi: { title: 'अकाउंट डिलीट शुरू', body: 'आपका सामान छिपा दिया गया है। 7 दिन में डिलीट पूरा होगा।' },
  },
};

const fill = (s: string, vars: Vars) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));

export function render(type: string, lang: Lang, vars: Vars) {
  const t = templates[type]?.[lang] ?? templates[type]?.en;
  if (!t) throw new Error(`unknown notification type ${type}`);
  return { title: fill(t.title, vars).slice(0, 80), body: fill(t.body, vars).slice(0, 200) };
}

export class Notifier {
  constructor(
    private db: Db,
    private push: Push,
  ) {}

  async toUser(userId: string, type: string, vars: Vars, data: Record<string, string> = {}) {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      select: { language: true, status: true, deviceTokens: { select: { fcmToken: true } } },
    });
    if (!user || user.status === 'DELETED') return;
    const { title, body } = render(type, user.language, vars);
    await this.db.notification.create({ data: { userId, type, title, body, data } });
    await this.sendPush(
      user.deviceTokens.map((d) => d.fcmToken),
      { title, body, data: { type, ...data } },
    );
  }

  async sendPush(tokens: string[], msg: { title: string; body: string; data?: Record<string, string> }) {
    if (!tokens.length) return 0;
    try {
      const res = await this.push.send(tokens, msg);
      if (res.deadTokens.length) {
        await this.db.deviceToken.deleteMany({ where: { fcmToken: { in: res.deadTokens } } });
      }
      return res.sent;
    } catch {
      // Push is best effort; the in-app list already has the message.
      return 0;
    }
  }
}
