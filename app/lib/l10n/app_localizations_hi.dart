// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Hindi (`hi`).
class LHi extends L {
  LHi([String locale = 'hi']) : super(locale);

  @override
  String get appName => 'Quickett Rentals';

  @override
  String get tagline => 'पास में, कुछ भी किराये पर';

  @override
  String get benefitFind =>
      'अपने इलाके के लोगों से कैमरा, औज़ार और बहुत कुछ पाएं';

  @override
  String get benefitChat => 'मालिक से सीधे WhatsApp पर बात करें';

  @override
  String get benefitEarn => 'बेकार पड़ा सामान किराये पे दो, कमाई करो';

  @override
  String get continueWithMobile => 'मोबाइल नंबर से आगे बढ़ें';

  @override
  String get justBrowse => 'बस देखना है';

  @override
  String get offlineBanner => 'इंटरनेट नहीं है — सेव किया हुआ दिखा रहे हैं';

  @override
  String get retry => 'फिर से कोशिश करें';

  @override
  String get updateTitle => 'कृपया Quickett अपडेट करें';

  @override
  String get updateBody =>
      'यह वर्ज़न पुराना हो गया है। अपडेट में बस एक मिनट लगेगा।';

  @override
  String get updateButton => 'Play Store पर अपडेट करें';

  @override
  String get enterMobileTitle => 'अपना मोबाइल नंबर डालें';

  @override
  String get mobileHint => '10 अंकों का मोबाइल नंबर';

  @override
  String get ageConsentPrefix => 'मेरी उम्र 18+ है और मैं ';

  @override
  String get terms => 'शर्तें';

  @override
  String get and => ' और ';

  @override
  String get privacyPolicy => 'प्राइवेसी पॉलिसी';

  @override
  String get ageConsentSuffix => 'मानता/मानती हूँ';

  @override
  String get sendOtp => 'OTP भेजें';

  @override
  String get numberNeverShown => 'आपका नंबर कभी सबको नहीं दिखाया जाता';

  @override
  String get loginTitle => 'Quickett में साइन इन करें';

  @override
  String get loginSub => 'Truecaller से एक टैप में, या SMS पर कोड लेकर।';

  @override
  String get truecallerContinue => 'Truecaller से आगे बढ़ें';

  @override
  String get truecallerNote =>
      'OTP की ज़रूरत नहीं। आपके Truecaller वाला नंबर लगेगा।';

  @override
  String get orUseOtp => 'या SMS से OTP लें';

  @override
  String get truecallerFailed =>
      'Truecaller आपका नंबर पक्का नहीं कर पाया। OTP से आगे बढ़ें।';

  @override
  String get consentNeeded => 'आगे बढ़ने के लिए यह बॉक्स टिक करें';

  @override
  String get orUseNumber => 'या अपना मोबाइल नंबर डालें';

  @override
  String get numberCheckNote =>
      'Truecaller आपका नंबर पक्का करने के लिए फ़्री SMS कोड भेजेगा।';

  @override
  String get checkingNumber => 'आपका नंबर जांच रहे हैं';

  @override
  String codeBySms(String number) {
    return 'Truecaller ने +91 $number पर SMS से भेजा';
  }

  @override
  String get numberCheckFailed =>
      'इस तरह नंबर पक्का नहीं हो पाया। दोबारा कोशिश करें।';

  @override
  String get invalidMobile => 'सही 10 अंकों का मोबाइल नंबर डालें';

  @override
  String get tooManyAttempts => '10 मिनट बाद फिर कोशिश करें';

  @override
  String get networkError =>
      'कनेक्ट नहीं हो पाया। इंटरनेट देखकर फिर कोशिश करें।';

  @override
  String get otpTitle => '6 अंकों का कोड डालें';

  @override
  String otpSentTo(Object number) {
    return '+91 $number पर भेजा गया';
  }

  @override
  String resendIn(Object seconds) {
    return '$seconds सेकंड में दोबारा भेजें';
  }

  @override
  String get resendCode => 'कोड दोबारा भेजें';

  @override
  String get changeNumber => 'नंबर बदलें';

  @override
  String get verify => 'वेरिफ़ाई करें';

  @override
  String get wrongCode => 'कोड सही नहीं है। SMS दोबारा देखें।';

  @override
  String get codeExpired => 'कोड की समय सीमा ख़त्म हो गई। नया कोड मंगाएं।';

  @override
  String get accountBlocked =>
      'यह अकाउंट ब्लॉक है। गलती लगे तो सपोर्ट से संपर्क करें।';

  @override
  String get profileTitle => 'अपने बारे में बताएं';

  @override
  String get yourName => 'आपका नाम';

  @override
  String get nameHelp => 'आपके सामान पर सिर्फ़ पहला नाम दिखेगा';

  @override
  String get nameInvalid => 'सिर्फ़ अक्षर, स्पेस और डॉट (2–40)';

  @override
  String get yourCity => 'आपका शहर';

  @override
  String get chooseCity => 'शहर चुनें';

  @override
  String get continueLabel => 'आगे बढ़ें';

  @override
  String get searchCity => 'शहर खोजें';

  @override
  String get comingSoon => 'जल्द आ रहा है';

  @override
  String comingSoonTitle(Object city) {
    return 'Quickett अभी $city में नहीं है';
  }

  @override
  String get comingSoonBody =>
      'हम शहर-दर-शहर शुरू कर रहे हैं। नीचे टैप करें, शुरू होते ही बता देंगे।';

  @override
  String get notifyMe => 'शुरू होने पर बताएं';

  @override
  String get waitlistDone => 'हो गया। हम आपको बता देंगे।';

  @override
  String get chooseAnotherCity => 'दूसरा शहर चुनें';

  @override
  String get navHome => 'होम';

  @override
  String get navSearch => 'खोजें';

  @override
  String get navMyItems => 'मेरा सामान';

  @override
  String get navSaved => 'सेव किए';

  @override
  String get navProfile => 'प्रोफ़ाइल';

  @override
  String get signInToContinue => 'आगे बढ़ने के लिए साइन इन करें';

  @override
  String get signInSheetBody =>
      'सामान सेव करने, मालिक से बात करने या किराये पे देने के लिए अकाउंट चाहिए।';

  @override
  String get signIn => 'साइन इन';

  @override
  String get notNow => 'अभी नहीं';

  @override
  String get sessionExpired => 'आपका सेशन ख़त्म हो गया। फिर से साइन इन करें।';

  @override
  String get serverDown => 'सर्वर जवाब नहीं दे रहा। एक मिनट बाद कोशिश करें।';

  @override
  String get searchHint => 'कैमरा, ड्रिल, सोफ़ा खोजें…';

  @override
  String get categories => 'कैटेगरी';

  @override
  String get requestBannerTitle => 'नहीं मिल रहा?';

  @override
  String get requestBannerBody => 'रिक्वेस्ट डालें, पास के मालिक जवाब देंगे';

  @override
  String get sponsored => 'स्पॉन्सर्ड';

  @override
  String latestIn(Object city) {
    return '$city में नया';
  }

  @override
  String get emptyCity => 'इस शहर में अभी कोई सामान नहीं — सबसे पहले आप डालें';

  @override
  String get putOnRent => 'सामान किराये पे दो';

  @override
  String get perDay => '/दिन';

  @override
  String get perWeek => '/हफ़्ता';

  @override
  String get perMonth => '/महीना';

  @override
  String kmAway(Object km) {
    return '$km किमी';
  }

  @override
  String get verified => 'वेरिफ़ाइड';

  @override
  String get filters => 'फ़िल्टर';

  @override
  String get sortNearest => 'सबसे पास';

  @override
  String get sortNewest => 'सबसे नया';

  @override
  String get sortPrice => 'सबसे सस्ता';

  @override
  String resultsCount(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count नतीजे',
      one: '1 नतीजा',
      zero: 'कोई नतीजा नहीं',
    );
    return '$_temp0';
  }

  @override
  String get noResultsTitle => 'इसके लिए कुछ नहीं मिला';

  @override
  String get noResultsBody =>
      'कोई और शब्द आज़माएं, या पास के मालिकों से पूछें।';

  @override
  String get requestThisItem => 'यह सामान मांगें';

  @override
  String get area => 'इलाका';

  @override
  String get anyArea => 'कोई भी इलाका';

  @override
  String get priceRange => 'किराया (₹)';

  @override
  String get min => 'कम से कम';

  @override
  String get max => 'ज़्यादा से ज़्यादा';

  @override
  String get rentPeriod => 'किराया प्रति';

  @override
  String get any => 'कोई भी';

  @override
  String get day => 'दिन';

  @override
  String get week => 'हफ़्ता';

  @override
  String get month => 'महीना';

  @override
  String get verifiedOnly => 'सिर्फ़ वेरिफ़ाइड मालिक';

  @override
  String get apply => 'लागू करें';

  @override
  String get clear => 'हटाएं';

  @override
  String get deposit => 'डिपॉज़िट';

  @override
  String get condition => 'हालत';

  @override
  String get condNEW => 'नया';

  @override
  String get condLIKE_NEW => 'नए जैसा';

  @override
  String get condGOOD => 'अच्छा';

  @override
  String get condFAIR => 'ठीक-ठाक';

  @override
  String memberSince(Object date) {
    return '$date से सदस्य';
  }

  @override
  String get chatOnWhatsapp => 'WhatsApp पर बात करें';

  @override
  String get noLongerAvailable => 'यह सामान अब उपलब्ध नहीं है';

  @override
  String get rentedOutNow => 'अभी किराये पर गया है';

  @override
  String get save => 'सेव करें';

  @override
  String get saved => 'सेव किया';

  @override
  String get share => 'शेयर';

  @override
  String get report => 'रिपोर्ट';

  @override
  String get safetyTitle => 'मिलने से पहले';

  @override
  String get openWhatsapp => 'WhatsApp खोलें';

  @override
  String get whatsappMissing => 'इस फ़ोन में WhatsApp नहीं है।';

  @override
  String get installWhatsapp => 'WhatsApp डाउनलोड करें';

  @override
  String get contactLimit =>
      'आज आपने कई मालिकों से संपर्क किया है। कल फिर कोशिश करें।';

  @override
  String get savedEmpty => 'किसी भी सामान पर दिल दबाकर सेव करें';

  @override
  String get remove => 'हटाएं';

  @override
  String get notAvailableShort => 'उपलब्ध नहीं';

  @override
  String get reportTitle => 'क्या गड़बड़ है?';

  @override
  String get reasonFAKE_ITEM => 'नकली सामान या फ़ोटो';

  @override
  String get reasonADVANCE_PAYMENT => 'एडवांस पैसे मांग रहा है';

  @override
  String get reasonWRONG_PRICE => 'गलत किराया';

  @override
  String get reasonOFFENSIVE => 'आपत्तिजनक';

  @override
  String get reasonOTHER => 'कुछ और';

  @override
  String get addNote => 'नोट लिखें (वैकल्पिक)';

  @override
  String get reportSent => 'बताने के लिए धन्यवाद। हम जांच करेंगे।';

  @override
  String get alreadyReported => 'आप पहले ही रिपोर्ट कर चुके हैं';

  @override
  String get blockOwner => 'इस व्यक्ति को ब्लॉक करें';

  @override
  String get blocked => 'ब्लॉक कर दिया। अब आप एक-दूसरे का सामान नहीं देखेंगे।';

  @override
  String get addItemTitle => 'सामान किराये पे दो';

  @override
  String get editItemTitle => 'सामान बदलें';

  @override
  String get photos => 'फ़ोटो';

  @override
  String get photosHelp => '1 से 8 असली फ़ोटो। पहली फ़ोटो कवर होगी।';

  @override
  String get addPhoto => 'फ़ोटो जोड़ें';

  @override
  String get camera => 'कैमरा';

  @override
  String get gallery => 'गैलरी';

  @override
  String get uploadFailed => 'अपलोड नहीं हुआ';

  @override
  String get title => 'टाइटल';

  @override
  String get titleHint => 'जैसे Canon 1500D, 18-55mm लेंस के साथ';

  @override
  String get category => 'कैटेगरी';

  @override
  String get rentPerDay => 'किराया प्रति दिन (₹)';

  @override
  String get rentPerWeek => 'किराया प्रति हफ़्ता (₹)';

  @override
  String get rentPerMonth => 'किराया प्रति महीना (₹)';

  @override
  String get atLeastOneRent => 'दिन, हफ़्ते या महीने का किराया डालें';

  @override
  String get depositOptional => 'डिपॉज़िट (₹, वैकल्पिक)';

  @override
  String get whatsappNumber => 'WhatsApp नंबर';

  @override
  String get whatsappHelp =>
      'खाली = आपका लॉगिन नंबर। सिर्फ़ \'बात करें\' दबाने पर दिखेगा।';

  @override
  String get description => 'विवरण';

  @override
  String get descriptionHint => 'क्या-क्या साथ है, हालत, कहाँ से लेना है';

  @override
  String get saveDraft => 'ड्राफ़्ट सेव करें';

  @override
  String get submit => 'जमा करें';

  @override
  String get titleLength => 'टाइटल 8–80 अक्षर का हो';

  @override
  String get descLength => 'विवरण 20–1,000 अक्षर का हो';

  @override
  String get priceRangeError => '₹1 से ₹10,00,000 तक पूरे रुपये';

  @override
  String get needPhoto => 'कम से कम एक फ़ोटो जोड़ें';

  @override
  String get contactRemoved =>
      'हमने टेक्स्ट से नंबर या लिंक हटा दिए। लोग WhatsApp बटन से ही संपर्क करेंगे।';

  @override
  String get discardTitle => 'बिना सेव किए छोड़ें?';

  @override
  String get discardBody => 'आपके बदलाव मिट जाएंगे।';

  @override
  String get leave => 'छोड़ें';

  @override
  String get stay => 'रुकें';

  @override
  String get itemLive => 'आपका सामान लाइव है';

  @override
  String get statusDRAFT => 'ड्राफ़्ट';

  @override
  String get statusREVIEW => 'जांच में';

  @override
  String get statusLIVE => 'लाइव';

  @override
  String get statusRENTED_OUT => 'किराये पर';

  @override
  String get statusHIDDEN => 'छिपा हुआ';

  @override
  String get statusPENDING => 'बाकी';

  @override
  String get statusAPPROVED => 'मंज़ूर';

  @override
  String get statusREJECTED => 'नामंज़ूर';

  @override
  String get edit => 'बदलें';

  @override
  String get markRented => 'किराये पर दिया';

  @override
  String get markAvailable => 'फिर उपलब्ध';

  @override
  String get pause => 'रोकें';

  @override
  String get delete => 'डिलीट';

  @override
  String get boost => 'बूस्ट';

  @override
  String get goLive => 'लाइव करें';

  @override
  String get deleteItemTitle => 'यह सामान डिलीट करें?';

  @override
  String get deleteItemBody => 'यह Quickett से हटा दिया जाएगा।';

  @override
  String get cancel => 'रद्द करें';

  @override
  String get myItemsEmpty => 'अपना पहला सामान किराये पे दो';

  @override
  String get noPlanTitle => 'कोई प्लान चालू नहीं';

  @override
  String get noPlanBody => 'प्लान लें ताकि लोग आपका सामान देख सकें।';

  @override
  String get choosePlan => 'प्लान चुनें';

  @override
  String daysLeft(num days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: '$days दिन बाकी',
      one: '1 दिन बाकी',
    );
    return '$_temp0';
  }

  @override
  String get renew => 'रिन्यू करें';

  @override
  String get upgrade => 'अपग्रेड';

  @override
  String get views => 'व्यू';

  @override
  String get whatsappChats => 'WhatsApp चैट';

  @override
  String get itemsLive => 'लाइव सामान';

  @override
  String get overLimit =>
      'प्लान की लिमिट पूरी है, इसलिए कुछ सामान ड्राफ़्ट में है।';

  @override
  String get plansTitle => 'प्लान';

  @override
  String get plansSoon => 'प्लान जल्द आएंगे';

  @override
  String get freePlans => 'फ़्री ऑफ़र';

  @override
  String get paidPlans => 'प्लान';

  @override
  String days(Object days) {
    return '$days दिन';
  }

  @override
  String itemsLimit(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count सामान',
      one: '1 सामान',
    );
    return '$_temp0';
  }

  @override
  String get unlimitedItems => 'असीमित सामान';

  @override
  String get activate => 'चालू करें';

  @override
  String get activateFree => 'फ़्री प्लान चालू करें';

  @override
  String payViaUpi(Object amount) {
    return 'UPI से $amount भरें';
  }

  @override
  String get alreadyUsed => 'आप यह ऑफ़र पहले ही ले चुके हैं';

  @override
  String get couponHint => 'कूपन है?';

  @override
  String get applyCoupon => 'लगाएं';

  @override
  String couponSaved(Object amount) {
    return 'आपकी बचत $amount';
  }

  @override
  String get total => 'कुल';

  @override
  String get waitingApproval => 'रिक्वेस्ट भेज दी। जांच के बाद चालू कर देंगे।';

  @override
  String planActive(Object date) {
    return '$date तक प्लान चालू';
  }

  @override
  String get payTitle => 'UPI से भुगतान';

  @override
  String get payTo => 'भुगतान';

  @override
  String get upiId => 'UPI ID';

  @override
  String get amount => 'रकम';

  @override
  String get paymentFor => 'किसके लिए';

  @override
  String get reference => 'रेफ़रेंस';

  @override
  String get openUpiApp => 'UPI ऐप से भरें';

  @override
  String get scanQr => 'या दूसरे फ़ोन से यह QR स्कैन करें';

  @override
  String get afterPaying => 'भुगतान के बाद वापस आकर UTR डालें।';

  @override
  String get iHavePaid => 'भुगतान कर दिया, UTR डालें';

  @override
  String get noUpiApp =>
      'कोई UPI ऐप नहीं मिला। QR स्कैन करें या ऊपर की UPI ID पर भरें।';

  @override
  String get utrTitle => 'UTR डालें';

  @override
  String get utrLabel => '12 अंकों का UTR / रेफ़रेंस नंबर';

  @override
  String get utrHelp =>
      'UPI ऐप → हिस्ट्री → यह पेमेंट खोलें। इसे UTR, UPI Ref No. या Transaction ID कहते हैं।';

  @override
  String get utrInvalid => 'UTR ठीक 12 अंकों का होना चाहिए';

  @override
  String get attachScreenshot => 'स्क्रीनशॉट लगाएं (वैकल्पिक)';

  @override
  String get screenshotAttached => 'स्क्रीनशॉट लगा दिया';

  @override
  String get utrUsed => 'यह UTR पहले ही इस्तेमाल हो चुका है';

  @override
  String get paymentStatusTitle => 'पेमेंट स्टेटस';

  @override
  String get stepSubmitted => 'जमा किया';

  @override
  String get stepChecking => 'बैंक स्टेटमेंट से मिलान';

  @override
  String get stepApproved => 'मंज़ूर';

  @override
  String get stepRejected => 'कन्फ़र्म नहीं हुआ';

  @override
  String get checkingNote =>
      'हम हर पेमेंट हाथ से जांचते हैं, आमतौर पर 4 कामकाजी घंटों में।';

  @override
  String get submitAgain => 'दोबारा जमा करें';

  @override
  String get myPayments => 'मेरे पेमेंट';

  @override
  String get boostTitle => 'इस सामान को बूस्ट करें';

  @override
  String get boostBody =>
      'बूस्ट किया सामान आपके चुने दिनों तक होम पर स्पॉन्सर्ड में दिखेगा।';

  @override
  String boostDays(Object days) {
    return '$days दिन';
  }

  @override
  String useCredit(Object count) {
    return 'बूस्ट क्रेडिट इस्तेमाल करें ($count बाकी)';
  }

  @override
  String get boostQueued => 'बूस्ट बुक हो गया। स्लॉट खाली होते ही शुरू होगा।';

  @override
  String get boostStarted => 'बूस्ट शुरू';

  @override
  String boostedTill(Object date) {
    return '$date तक बूस्ट';
  }

  @override
  String get notificationsTitle => 'नोटिफ़िकेशन';

  @override
  String get notificationsEmpty =>
      'अभी कुछ नहीं। पेमेंट अपडेट और रिक्वेस्ट यहाँ दिखेंगी।';

  @override
  String get markAllRead => 'सब पढ़ा हुआ';

  @override
  String get pushAskTitle => 'अपडेट चाहिए?';

  @override
  String get pushAskBody =>
      'पेमेंट मंज़ूर होने या किसी को आपका सामान चाहिए होने पर बताएंगे। कोई स्पैम नहीं।';

  @override
  String get allow => 'अनुमति दें';

  @override
  String get editProfile => 'प्रोफ़ाइल बदलें';

  @override
  String get startRenting => 'किराये पे देना शुरू करें';

  @override
  String get myPlan => 'मेरा प्लान';

  @override
  String get language => 'भाषा';

  @override
  String get helpSafety => 'मदद और सुरक्षा';

  @override
  String get termsPrivacy => 'शर्तें और प्राइवेसी';

  @override
  String get deleteMyAccount => 'मेरा अकाउंट डिलीट करें';

  @override
  String get logout => 'लॉग आउट';

  @override
  String get referFriend => 'दोस्त को बुलाएं';

  @override
  String get requests => 'मेरी रिक्वेस्ट';

  @override
  String get getVerified => 'ID वेरिफ़ाई कराएं';

  @override
  String get myShop => 'मेरा शॉप पेज';

  @override
  String get guestProfile => 'आप गेस्ट के रूप में देख रहे हैं';

  @override
  String get deleteTitle => 'अपना अकाउंट डिलीट करें';

  @override
  String get deleteWhat =>
      'डिलीट होगा: आपकी प्रोफ़ाइल, सारा सामान और फ़ोटो, सेव किए आइटम, रिक्वेस्ट, नोटिफ़िकेशन, शॉप पेज और ID फ़ोटो।';

  @override
  String get deleteKept =>
      'रखा जाएगा: टैक्स के लिए ज़रूरी पेमेंट रिकॉर्ड, बिना आपके नाम या नंबर के।';

  @override
  String get deleteTiming =>
      'आपका सामान तुरंत छिप जाएगा। बाकी सब 7 दिन में हट जाएगा।';

  @override
  String get deletePlanWarning =>
      'आपका चालू प्लान ख़त्म हो जाएगा, पैसे वापस नहीं होंगे।';

  @override
  String get reasonOptional => 'वजह (वैकल्पिक)';

  @override
  String get confirmWithOtp => 'OTP से कन्फ़र्म करें';

  @override
  String get deleteFinal => 'अकाउंट डिलीट करें';

  @override
  String get deleteStarted => 'डिलीट शुरू हो गया। आप लॉग आउट हो गए हैं।';

  @override
  String get howItWorks => 'किराया कैसे चलता है';

  @override
  String get howItWorksBody =>
      'सामान ढूंढें, WhatsApp पर मालिक से बात करें और तारीख़, किराया, डिपॉज़िट आपस में तय करें। Quickett कोई कमीशन नहीं लेता और पैसे नहीं रखता।';

  @override
  String get safetyTips => 'सुरक्षा टिप्स';

  @override
  String get faqs => 'सवाल-जवाब';

  @override
  String get contactSupport => 'सपोर्ट से बात करें';

  @override
  String get grievanceOfficer => 'शिकायत अधिकारी';

  @override
  String get referTitle => 'दोस्त को बुलाएं';

  @override
  String referBody(Object days) {
    return 'जब आपका बुलाया दोस्त पहला प्लान लेगा, आपको $days दिन फ़्री मिलेंगे।';
  }

  @override
  String get yourCode => 'आपका कोड';

  @override
  String get shareCode => 'इनवाइट शेयर करें';

  @override
  String rewardsEarned(Object count, Object days) {
    return '$count इनाम · $days दिन मिले';
  }

  @override
  String get haveCode => 'दोस्त से कोड मिला है?';

  @override
  String get codeApplied => 'कोड लग गया';

  @override
  String get shareCardTitle => 'यह सामान शेयर करें';

  @override
  String get whatsappStatus => 'WhatsApp स्टेटस';

  @override
  String get copyLink => 'लिंक कॉपी करें';

  @override
  String get more => 'और';

  @override
  String get linkCopied => 'लिंक कॉपी हो गया';

  @override
  String get requestTitle => 'सामान मांगें';

  @override
  String get requestWhat => 'आपको क्या चाहिए?';

  @override
  String get requestWhatHint => 'जैसे रविवार की शादी के लिए DSLR';

  @override
  String get fromDate => 'कब से';

  @override
  String get toDate => 'कब तक';

  @override
  String get post => 'पोस्ट करें';

  @override
  String requestPosted(Object count) {
    return 'पोस्ट हो गया। पास के $count मालिकों को बताया गया।';
  }

  @override
  String get requestLimit => 'आप दिन में 5 रिक्वेस्ट डाल सकते हैं।';

  @override
  String get requestsEmpty => 'अभी कोई रिक्वेस्ट नहीं';

  @override
  String get replyOnWhatsapp => 'WhatsApp पर जवाब दें';

  @override
  String get nearMeAskTitle => 'दूरी से लगाएं?';

  @override
  String get nearMeAskBody =>
      'हम एक बार आपकी अंदाज़न लोकेशन (करीब 500 मी) से सामान लगाते हैं। यह सेव नहीं होती।';

  @override
  String get useMyLocation => 'मेरी लोकेशन लें';

  @override
  String get locationDenied => 'लोकेशन बंद है, इसलिए शहर के हिसाब से लगाया।';

  @override
  String get idTitle => 'वेरिफ़ाइड निशान पाएं';

  @override
  String get idBody =>
      'सरकारी ID के आगे के हिस्से की साफ़ फ़ोटो डालें। इसे सिर्फ़ हमारी सीनियर टीम देखती है और जांच के 30 दिन बाद डिलीट हो जाती है। ID नंबर कभी नहीं मांगा जाता।';

  @override
  String get uploadId => 'ID फ़ोटो डालें';

  @override
  String get idPending => 'आपकी ID की जांच हो रही है।';

  @override
  String get idVerified => 'आप वेरिफ़ाइड हैं।';

  @override
  String idRejected(Object reason) {
    return 'वेरिफ़ाई नहीं हुआ: $reason';
  }

  @override
  String get shopTitle => 'शॉप पेज';

  @override
  String get shopNeedsBusiness => 'शॉप पेज बिज़नेस प्लान के साथ मिलता है।';

  @override
  String get shopName => 'दुकान का नाम';

  @override
  String get timings => 'समय';

  @override
  String get about => 'परिचय';

  @override
  String get logo => 'लोगो';

  @override
  String get shopSaved => 'शॉप पेज सेव हो गया';

  @override
  String get english => 'English';

  @override
  String get hindi => 'हिंदी';

  @override
  String get somethingWrong => 'कुछ गड़बड़ हुई। फिर से कोशिश करें।';

  @override
  String get galleryTitle => 'कंपोनेंट गैलरी';

  @override
  String get homeHeadline => 'आज क्या किराये पर लेना है?';

  @override
  String get requestCta => 'अनुरोध करें';

  @override
  String get activePlan => 'चालू प्लान';

  @override
  String get yourPlan => 'आपका प्लान';

  @override
  String get manage => 'बदलें';

  @override
  String get listerTag => 'लिस्टर';

  @override
  String get addNewListing => 'नई लिस्टिंग जोड़ें';

  @override
  String get inviteTitle => 'दोस्तों को बुलाएं, मुफ़्त दिन पाएं';

  @override
  String get inviteBody =>
      'जब कोई दोस्त आपके कोड से प्लान खरीदे, तो दोनों को अतिरिक्त दिन मिलते हैं।';

  @override
  String get skip => 'छोड़ें';

  @override
  String get next => 'आगे';

  @override
  String get getStarted => 'शुरू करें';

  @override
  String get intro1Title => 'पास में कुछ भी किराये पर लें';

  @override
  String get intro1Body =>
      'कैमरा, ड्रिल, सोफ़ा, पार्टी लाइट और भी बहुत कुछ, अपने ही शहर के लोगों से। एक दिन, एक हफ़्ते या एक महीने के लिए।';

  @override
  String get intro2Title => 'मालिक से सीधे बात करें';

  @override
  String get intro2Body =>
      'पूछें, तय करें और खुद मिलें। कोई बिचौलिया नहीं, कोई बुकिंग फ़ीस नहीं। आपका नंबर कभी सबको नहीं दिखता।';

  @override
  String get intro3Title => 'बेकार पड़ी चीज़ों से कमाएं';

  @override
  String get intro3Body =>
      'अलमारी में रखा कैमरा अपनी कीमत खुद निकाल सकता है। दो मिनट में किराये पर डालें, पास के लोग उसे ढूंढ लेंगे।';

  @override
  String get introAsk => 'क्या कैमरा शनिवार को खाली है?';

  @override
  String get introReply => 'हाँ! सुबह 10 बजे ले जाइए';

  @override
  String get introPrivate => 'नंबर निजी रहता है';

  @override
  String get cheerDone => 'ठीक है';

  @override
  String get cheerPaidTitle => 'भुगतान मंज़ूर!';

  @override
  String cheerPaidBody(String plan) {
    return '$plan चालू हो गया। आपकी चीज़ें अब पास के लोगों को दिख रही हैं।';
  }

  @override
  String get cheerBoostBody => 'आपकी चीज़ अब सबसे ऊपर दिख रही है।';

  @override
  String get cheerSentTitle => 'भुगतान जाँच के लिए भेजा गया';

  @override
  String get cheerSentBody =>
      'हम इसे बैंक स्टेटमेंट से मिलाते हैं, आमतौर पर कुछ घंटों में।';

  @override
  String get cheerPlanTitle => 'प्लान चालू!';

  @override
  String get cheerWelcome => 'सब तैयार है';

  @override
  String get cheerWelcomeBody =>
      'देखिए आपके आस-पास लोगों ने क्या-क्या किराये पर रखा है।';

  @override
  String get cheerIdTitle => 'ID भेज दी गई';

  @override
  String get cheerIdBody => 'टीम के जाँचने के बाद वेरिफ़ाइड निशान लग जाएगा।';

  @override
  String get cheerRequestTitle => 'अनुरोध पोस्ट हो गया';

  @override
  String get cheerReviewTitle => 'जाँच के लिए भेजा गया';

  @override
  String get noPaymentsYet =>
      'अभी कोई भुगतान नहीं। प्लान या बूस्ट खरीदने पर वह यहाँ अपनी स्थिति के साथ दिखेगा।';

  @override
  String get greetMorning => 'सुप्रभात';

  @override
  String get greetAfternoon => 'नमस्ते';

  @override
  String get greetEvening => 'शुभ संध्या';

  @override
  String get searchFor => 'खोजें: ';

  @override
  String get chatInApp => 'चैट';

  @override
  String get chatsTitle => 'चैट';

  @override
  String get chatsEmpty =>
      'अभी कोई चैट नहीं। कोई चीज़ खोलें और मालिक से कुछ भी पूछने के लिए चैट दबाएं।';

  @override
  String get chatHint => 'संदेश';

  @override
  String get chatTyping => 'लिख रहे हैं…';

  @override
  String get chatToday => 'आज';

  @override
  String get chatYesterday => 'कल';

  @override
  String get chatCantReply => 'आप इस चैट में जवाब नहीं दे सकते।';

  @override
  String get chatYouBlocked => 'आपने इस व्यक्ति को ब्लॉक किया है।';

  @override
  String get chatNumberBlocked =>
      'चैट में मोबाइल नंबर नहीं भेजे जा सकते। बात यहीं करें, इसमें दोनों की सुरक्षा है।';

  @override
  String get chatScamWarn =>
      'सावधान: इसमें पहले पैसे मांगे गए हैं। चीज़ देखे बिना कभी भुगतान न करें।';

  @override
  String get chatSafety =>
      'सब कुछ यहीं बात करके तय करें। चीज़ देखे बिना कभी पहले से पैसे न दें।';

  @override
  String get chatNotSent => 'नहीं भेजा गया। दोबारा कोशिश के लिए दबाएं।';

  @override
  String get chatOlder => 'पुराने संदेश';

  @override
  String get chatItemGone => 'यह चीज़ अब लिस्ट नहीं है';

  @override
  String get chatYou => 'आप: ';

  @override
  String get chatAsk1 => 'क्या यह उपलब्ध है?';

  @override
  String get chatAsk2 => 'आख़िरी कीमत क्या है?';

  @override
  String get chatAsk3 => 'कहाँ से ले सकते हैं?';

  @override
  String get chatOwner1 => 'हाँ, उपलब्ध है';

  @override
  String get chatOwner2 => 'माफ़ कीजिए, उन तारीख़ों पर बुक है';

  @override
  String get chatOwner3 => 'आप कब लेना चाहेंगे?';

  @override
  String chatAbout(String item) {
    return '$item के बारे में';
  }

  @override
  String get chatOffline => 'जुड़ रहे हैं…';

  @override
  String get chatNoName => 'Quickett यूज़र';

  @override
  String get whatsappShort => 'WhatsApp';

  @override
  String get rentSendDates => 'किराये की तारीख़ें भेजें';

  @override
  String get rentDatesTitle => 'किराये की तारीख़ें';

  @override
  String get rentPickDates => 'तारीख़ें चुनें';

  @override
  String get rentAmount => 'कुल किराया (₹)';

  @override
  String get rentAmountHint => 'ख़ाली छोड़ें तो आपकी दरों से';

  @override
  String get rentDeposit => 'डिपॉज़िट (₹)';

  @override
  String get rentNote => 'नोट (वैकल्पिक)';

  @override
  String get rentNoteHint => 'लेने का समय, क्या-क्या साथ है…';

  @override
  String rentSend(String name) {
    return '$name को भेजें';
  }

  @override
  String rentStatusPROPOSED(String name) {
    return '$name के पक्का करने का इंतज़ार';
  }

  @override
  String rentStatusPROPOSEDSeeker(String name) {
    return '$name ने ये तारीख़ें भेजीं';
  }

  @override
  String get rentStatusCONFIRMED => 'पक्का';

  @override
  String get rentStatusACTIVE => 'किरायेदार के पास';

  @override
  String get rentStatusRETURNED => 'लौटा दिया';

  @override
  String get rentStatusDECLINED => 'मंज़ूर नहीं';

  @override
  String get rentStatusCANCELLED => 'रद्द';

  @override
  String get rentStatusEXPIRED => 'समय निकल गया';

  @override
  String rentDays(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n दिन',
      one: '1 दिन',
    );
    return '$_temp0';
  }

  @override
  String rentRentLine(String rent, String deposit) {
    return 'किराया $rent · डिपॉज़िट $deposit';
  }

  @override
  String get rentConfirm => 'पक्का करें';

  @override
  String get rentDecline => 'अभी नहीं';

  @override
  String get rentCancel => 'किराया रद्द करें';

  @override
  String get rentHandover => 'सौंप दिया';

  @override
  String get rentMarkReturned => 'वापस मिल गया';

  @override
  String rentRate(String name) {
    return '$name को रेटिंग दें';
  }

  @override
  String get rentHandoverTitle => 'सामान सौंपें';

  @override
  String get rentReturnTitle => 'सामान वापस मिला';

  @override
  String get rentPhotos => 'सामान की फ़ोटो (4 तक)';

  @override
  String rentPhotosHelp(String name) {
    return 'ये सिर्फ़ आप और $name देख सकते हैं। बाद में किसी बात पर असहमति हो तो काम आती हैं।';
  }

  @override
  String get rentAddPhoto => 'फ़ोटो जोड़ें';

  @override
  String get rentConditionHint => 'हालत, क्या-क्या साथ है…';

  @override
  String get rentDone => 'हो गया';

  @override
  String rentRateTitle(String name) {
    return '$name के साथ कैसा रहा?';
  }

  @override
  String get rentRateHint => 'अगले व्यक्ति के लिए कुछ शब्द (वैकल्पिक)';

  @override
  String get rentRateSend => 'रेटिंग भेजें';

  @override
  String get rentYourRating => 'आपकी रेटिंग';

  @override
  String rentTheirRating(String name) {
    return '$name ने आपको रेटिंग दी';
  }

  @override
  String get rentHandedNote => 'सौंपते समय';

  @override
  String get rentReturnedNote => 'लौटाते समय';

  @override
  String get rentConfirmedToast => 'किराया पक्का हुआ';

  @override
  String get myRentals => 'मेरे किराये';

  @override
  String get myRentalsEmpty =>
      'अभी कोई किराया नहीं। चैट में तारीख़ें तय होंगी तो यहाँ दिखेंगी।';

  @override
  String reviewsTitle(String name) {
    return '$name की रेटिंग';
  }

  @override
  String get reviewsEmpty => 'अभी कोई रेटिंग नहीं।';

  @override
  String reviewsCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n रेटिंग',
      one: '1 रेटिंग',
    );
    return '$_temp0';
  }

  @override
  String reviewAsRenter(String item) {
    return '$item किराये पर लिया';
  }

  @override
  String reviewAsOwner(String item) {
    return '$item किराये पर दिया';
  }

  @override
  String get noRatingsYet => 'Quickett पर नए';

  @override
  String get bookedTitle => 'बुक तारीख़ें';

  @override
  String get bookedNone => 'अगले कुछ महीनों तक ख़ाली';

  @override
  String bookedFrom(String start, String end) {
    return '$start – $end';
  }

  @override
  String get itemRentFor => 'कितने दिन के लिए';

  @override
  String itemPeriod(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n दिन',
      one: '1 दिन',
    );
    return '$_temp0';
  }

  @override
  String get itemPickStart => 'शुरू होने की तारीख़ चुनें';

  @override
  String get itemChangeDates => 'तारीख़ बदलने के लिए टैप करें';

  @override
  String get itemRefundable => 'वापस मिलने वाली जमा राशि';

  @override
  String itemBook(String amount) {
    return 'बुक करें $amount';
  }

  @override
  String get itemBookPlain => 'बुक करें';

  @override
  String itemRentals(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count बार किराए पर',
      one: '1 बार किराए पर',
      zero: 'अभी कोई किराया नहीं',
    );
    return '$_temp0';
  }

  @override
  String get itemOnlyYou => 'ये आंकड़े सिर्फ़ आपको दिखते हैं';

  @override
  String get itemViews => 'व्यूज़';

  @override
  String get itemChats => 'चैट';

  @override
  String get itemWaTaps => 'WhatsApp टैप';

  @override
  String get itemVerifiedLister => 'वेरिफ़ाइड लिस्टर';

  @override
  String get itemLister => 'लिस्टर';

  @override
  String get chatAboutSeeker => 'आप इस सामान के बारे में बात कर रहे हैं';

  @override
  String chatAboutOwner(String name) {
    return '$name आपके सामान के बारे में पूछ रहे हैं';
  }

  @override
  String chatAskedDates(String dates) {
    return '$dates के लिए पूछा';
  }

  @override
  String get itemWeek => '1 हफ़्ता';

  @override
  String get policyTitle => 'हमने अपनी प्राइवेसी पॉलिसी अपडेट की है';

  @override
  String get policyBody =>
      'क्या बदला है पढ़ें और Quickett इस्तेमाल करते रहने के लिए स्वीकार करें।';

  @override
  String get policyPoint1 =>
      'ऐप में आप क्या करते हैं (साइन इन, सर्च, कौन से सामान खोले या सेव किए), उसका रिकॉर्ड हम 180 दिन रखते हैं, ताकि धोखाधड़ी रुके और आपकी मदद हो सके।';

  @override
  String get policyPoint2 =>
      'आपकी चैट निजी रहती है। हमारी टीम चैट तभी पढ़ सकती है जब आप में से कोई दूसरे की शिकायत करे, और हर बार इसका रिकॉर्ड रहता है।';

  @override
  String get policyRead => 'पूरी पॉलिसी पढ़ें';

  @override
  String get policyAccept => 'मैं सहमत हूँ, आगे बढ़ें';

  @override
  String get policySignOut => 'इसके बजाय साइन आउट करें';

  @override
  String get issueReport => 'समस्या बताएँ';

  @override
  String get checkYouOk => 'आपने लेते समय जाँचा: सब ठीक था';

  @override
  String get checkYouProblem => 'आपको लेते समय गड़बड़ मिली';

  @override
  String checkTheyOk(String name) {
    return '$name ने लेते समय जाँचा: सब ठीक था';
  }

  @override
  String checkTheyProblem(String name) {
    return '$name को लेते समय गड़बड़ मिली';
  }

  @override
  String get condOk => 'पहले जैसा';

  @override
  String get condDamage => 'टूट-फूट';

  @override
  String get condMissing => 'कुछ गायब';

  @override
  String depositBack(String amount) {
    return '$amount डिपॉज़िट लौटा दिया';
  }

  @override
  String depositKept(String amount) {
    return '$amount डिपॉज़िट अभी नहीं लौटाया';
  }

  @override
  String get photosRemoved =>
      'किराया ख़त्म होने के 90 दिन बाद फ़ोटो हटा दी गईं।';

  @override
  String get checkThanks => 'धन्यवाद। अच्छे से इस्तेमाल करें!';

  @override
  String get checkTitle => 'सामान मिल गया? अभी जाँच लें';

  @override
  String checkBody(String name) {
    return '$name की फ़ोटो से मिलाकर देखें। कुछ गड़बड़ हो तो 48 घंटे के अंदर बताएँ।';
  }

  @override
  String get checkOk => 'सब ठीक है';

  @override
  String get checkProblem => 'कुछ गड़बड़ है';

  @override
  String get issueDAMAGE => 'सामान टूटा-फूटा लौटा';

  @override
  String get issueNOT_RETURNED => 'अभी तक लौटाया नहीं';

  @override
  String get issueNOT_AS_SHOWN => 'फ़ोटो जैसा नहीं था';

  @override
  String get issueDEPOSIT_NOT_RETURNED => 'डिपॉज़िट नहीं लौटाया';

  @override
  String issueYou(String kind) {
    return 'आपने बताया: $kind';
  }

  @override
  String issueThem(String name, String kind) {
    return '$name ने बताया: $kind';
  }

  @override
  String get issueOpen =>
      'हमारी टीम देख रही है, ज़रूरत हो तो दोनों को कॉल करेगी।';

  @override
  String issueSorted(String note) {
    return 'सुलझ गया: $note';
  }

  @override
  String rentPhotosMin(int n) {
    return 'कम से कम $n फ़ोटो लें';
  }

  @override
  String get returnPhotoNeeded => 'समस्या दिखाती एक फ़ोटो लें';

  @override
  String get returnNoteNeeded => 'कुछ शब्दों में बताएँ क्या गड़बड़ है';

  @override
  String get depositAnswerNeeded => 'बताएँ कि डिपॉज़िट लौटाया या नहीं';

  @override
  String handoverHelp(String name) {
    return 'सामने से और पुराने निशान या खरोंच की फ़ोटो लें। इन्हें सिर्फ़ आप, $name और (समस्या होने पर) हमारी टीम देख सकती है।';
  }

  @override
  String returnHelp(String name) {
    return '$name के जाने से पहले सामान जाँच लें। बाद में असहमति हो तो फ़ोटो काम आती हैं।';
  }

  @override
  String get returnHow => 'सामान किस हालत में लौटा?';

  @override
  String returnProblemHelp(String name) {
    return 'हम समस्या दर्ज करेंगे और $name को बताएँगे। शर्तों के अनुसार नुकसान का पैसा किराएदार देता है।';
  }

  @override
  String photoCount(int n) {
    return '4 में से $n';
  }

  @override
  String photoCountMin(int n, int min) {
    return '4 में से $n · कम से कम $min';
  }

  @override
  String get returnWhatWrong => 'क्या गड़बड़ है?';

  @override
  String get returnWhatWrongHint => 'जैसे लेंस कैप गायब, साइड में खरोंच';

  @override
  String depositQ(String amount) {
    return 'क्या आपने $amount डिपॉज़िट लौटा दिया?';
  }

  @override
  String get depositYes => 'हाँ, लौटा दिया';

  @override
  String get depositNo => 'अभी नहीं';

  @override
  String get depositNoHelp =>
      'इसे सिर्फ़ नुकसान की भरपाई के लिए रखें, और हमारी टीम के ज़रिए निपटाएँ।';

  @override
  String get checkSheetTitle => 'क्या गड़बड़ है?';

  @override
  String checkSheetHelp(String name) {
    return 'एक फ़ोटो और कुछ शब्द लिखें। $name और हमारी टीम इसे देखेंगे।';
  }

  @override
  String get issueHelp =>
      'हमारी टीम दोनों तरफ़ की फ़ोटो देखती है और ज़रूरत हो तो कॉल करती है।';

  @override
  String get issueNoteMin => 'कम से कम 10 अक्षर लिखें';

  @override
  String get checkHint => 'जैसे स्क्रीन पर दरार जो फ़ोटो में नहीं थी';

  @override
  String get issueHint => 'क्या हुआ, और कब?';

  @override
  String get issueTermsNote =>
      'नुकसान का पैसा किराएदार Quickett के ज़रिए तय रक़म के हिसाब से देता है (शर्तें, भाग 5)।';

  @override
  String get issueSent => 'भेज दिया। हमारी टीम देखेगी।';

  @override
  String get issueSend => 'भेजें';

  @override
  String get dueToday => 'आज लौटाना है';

  @override
  String dueLate(int days) {
    return '$days दिन देर';
  }

  @override
  String dueOwner(String name, String item) {
    return '$name आपका $item लौटाएँगे';
  }

  @override
  String dueSeeker(String item, String name) {
    return '$item $name को लौटाएँ';
  }

  @override
  String get recentTitle => 'आपने देखा था';

  @override
  String get similarTitle => 'आस-पास मिलती-जुलती चीज़ें';

  @override
  String get reply10m => 'आमतौर पर 10 मिनट में जवाब देते हैं';

  @override
  String get reply1h => 'आमतौर पर एक घंटे में जवाब देते हैं';

  @override
  String get replyFewHours => 'आमतौर पर कुछ घंटों में जवाब देते हैं';

  @override
  String get replyDay => 'आमतौर पर एक दिन में जवाब देते हैं';

  @override
  String alertUpTo(String amount) {
    return '$amount तक';
  }

  @override
  String get alertVerified => 'वेरिफ़ाइड लिस्टर';

  @override
  String get alertNeedFilter => 'पहले लिखें क्या चाहिए या कोई कैटेगरी चुनें';

  @override
  String get alertSaved => 'हो गया। मिलते ही हम बताएँगे।';

  @override
  String get alertTitle => 'मिलते ही मुझे बताएँ';

  @override
  String alertBody(String city) {
    return '$city में ऐसा नया सामान आते ही हम नोटिफ़िकेशन भेजेंगे। 90 दिन तक, दिन में ज़्यादा से ज़्यादा 5।';
  }

  @override
  String get alertVerifiedOnly => 'सिर्फ़ ID-वेरिफ़ाइड लिस्टर से';

  @override
  String get alertSave => 'अलर्ट चालू करें';

  @override
  String get alertStrip => 'और विकल्प चाहिए? अलर्ट लगाएँ';

  @override
  String get alertStripEmpty => 'मिलते ही मुझे बताएँ';

  @override
  String get alertStripSub => 'नया सामान आते ही हम बताएँगे';

  @override
  String get alertsTitle => 'मेरे अलर्ट';

  @override
  String get alertsEmpty =>
      'अभी कोई अलर्ट नहीं। कुछ खोजें और \"मिलते ही मुझे बताएँ\" दबाएँ।';

  @override
  String get alertsSearch => 'खोजें';

  @override
  String get alertsHelp =>
      'नया मिलता-जुलता सामान आने पर नोटिफ़िकेशन मिलता है। अलर्ट 90 दिन बाद अपने आप बंद हो जाते हैं।';

  @override
  String get alertNoMatches => 'अभी कुछ नया नहीं';

  @override
  String alertMatches(int n) {
    return '$n मिले';
  }

  @override
  String alertUntil(String date) {
    return '$date तक';
  }

  @override
  String get alertDeleted => 'अलर्ट हटा दिया';

  @override
  String get depositRequired => 'सिक्योरिटी डिपॉज़िट (₹)';

  @override
  String get depositMin => 'कम से कम ₹100';

  @override
  String get depositExplain =>
      'सामान देते समय लें और ठीक-ठाक लौटने पर वापस करें। कुछ टूटे तो इससे भरपाई होती है।';

  @override
  String depositSuggest(String amount) {
    return 'इस किराए पर लोग लगभग $amount लेते हैं। यही रखें';
  }

  @override
  String get agrTitle => 'किराया अनुबंध';

  @override
  String agrIntro(String name) {
    return 'पक्का करने से पहले पढ़ लें। आपको और $name दोनों को इसकी PDF मिलेगी।';
  }

  @override
  String get agrItem => 'सामान';

  @override
  String get agrDates => 'तारीख़ें';

  @override
  String get agrRent => 'किराया';

  @override
  String get agrLister => 'देने वाले';

  @override
  String get agrRenter => 'लेने वाले';

  @override
  String get agrRef => 'बुकिंग';

  @override
  String get agrTerms => 'आप दोनों किस पर राज़ी हैं';

  @override
  String agrVersion(String version) {
    return 'अनुबंध संस्करण $version';
  }

  @override
  String get agrCheck =>
      'मैंने यह किराया अनुबंध पढ़ लिया है और मैं इससे सहमत हूँ';

  @override
  String get agrConfirm => 'सहमत हूँ, पक्का करें';

  @override
  String get agrNeedTick => 'पहले बॉक्स पर टिक करके सहमति दें';

  @override
  String agrDoneBody(String dates) {
    return '$dates। अनुबंध की PDF चैट में तैयार है।';
  }

  @override
  String get payTitleBlock => 'भुगतान';

  @override
  String get payRent => 'किराया';

  @override
  String get payDeposit => 'डिपॉज़िट (वापस मिलेगा)';

  @override
  String get methodUpi => 'UPI';

  @override
  String get methodCash => 'नकद';

  @override
  String get payStDue => 'अभी नहीं चुकाया';

  @override
  String payStReceived(String method) {
    return 'आपको मिल गया · $method';
  }

  @override
  String payStGotIt(String name, String method) {
    return '$name को मिल गया · $method';
  }

  @override
  String payStClaimed(String name) {
    return '$name कह रहे हैं UPI से चुका दिया। अपना UPI ऐप देख लें।';
  }

  @override
  String payStClaimedRef(String name, String last4) {
    return '$name कह रहे हैं UPI से चुका दिया, रेफ़ आख़िरी अंक $last4। अपना UPI ऐप देख लें।';
  }

  @override
  String payStWaiting(String name) {
    return 'चुका दिया। $name के पक्का करने का इंतज़ार';
  }

  @override
  String get payStNotYou => 'आपने बताया कि पैसा नहीं पहुँचा';

  @override
  String payStNotThem(String name) {
    return '$name को अभी नहीं मिला। अपना UPI ऐप देखें या चैट में पूछें।';
  }

  @override
  String get payGotIt => 'मिल गया';

  @override
  String get payNotGot => 'नहीं मिला';

  @override
  String get payMarkReceived => 'मिल गया, दर्ज करें';

  @override
  String payHowPaid(String name, String amount) {
    return '$name ने $amount कैसे दिए?';
  }

  @override
  String get payMarkHint =>
      'पैसा हाथ में आने के बाद ही दर्ज करें। किराये की रसीद लेने वाले को मिल जाएगी।';

  @override
  String get payGotCash => 'नकद में';

  @override
  String get payGotUpi => 'UPI से';

  @override
  String get payMarked => 'मिल गया, दर्ज हो गया';

  @override
  String get payReceiptMade => 'दर्ज हो गया। रसीद तैयार है।';

  @override
  String payNow(String name) {
    return '$name को चुकाएँ';
  }

  @override
  String payFromDay(String date) {
    return 'आप $date से चुका सकते हैं, लेने से एक दिन पहले।';
  }

  @override
  String paySheetTitle(String name) {
    return '$name को चुकाएँ';
  }

  @override
  String payDirect(String name) {
    return 'पैसा सीधे $name को जाता है। Quickett न इसे रखता है, न कुछ काटता है।';
  }

  @override
  String payNoUpi(String name) {
    return '$name ने अभी UPI ID नहीं डाली है। लेते समय नकद दें, या चैट में पूछ लें।';
  }

  @override
  String get payCopyUpi => 'UPI ID कॉपी करें';

  @override
  String get payUpiCopied => 'UPI ID कॉपी हो गई';

  @override
  String payByUpi(String amount) {
    return 'UPI से $amount चुकाएँ';
  }

  @override
  String get payAfter =>
      'UPI ऐप में हो गया? यहाँ बताएँ ताकि देने वाले जाँच सकें।';

  @override
  String get payUtrOptional => 'UPI रेफ़रेंस (ज़रूरी नहीं)';

  @override
  String get payUtrHelp => '12 अंक, आपके UPI ऐप में पेमेंट की जानकारी में';

  @override
  String payIPaid(String amount) {
    return 'मैंने $amount चुका दिए';
  }

  @override
  String get payOpenAgain => 'UPI ऐप फिर खोलें';

  @override
  String get payShowQr => 'QR दिखाएँ';

  @override
  String get payHideQr => 'QR छिपाएँ';

  @override
  String get payClaimSentTitle => 'भेज दिया';

  @override
  String payClaimSent(String name) {
    return '$name अपने खाते में देखकर पक्का कर देंगे।';
  }

  @override
  String payCashInfo(String name) {
    return 'नकद दे रहे हैं? लेते समय $name को दें। वे यहाँ दर्ज करेंगे और आपको रसीद मिलेगी।';
  }

  @override
  String get docAgreement => 'अनुबंध';

  @override
  String get docReceipt => 'किराये की रसीद';

  @override
  String get docPdf => 'PDF · शेयर करने के लिए दबाएँ';

  @override
  String get docNotYet => 'अभी तैयार नहीं';

  @override
  String docAgreementAbout(String ref) {
    return 'बुकिंग $ref, लेने वाले ने ऐप में मंज़ूर किया।';
  }

  @override
  String docReceiptAbout(String no) {
    return 'रसीद $no। पैसा सीधे देने वाले को गया।';
  }

  @override
  String get docShare => 'WhatsApp पर भेजें';

  @override
  String get docOpen => 'PDF खोलें';

  @override
  String get docCantOpen => 'PDF नहीं खुली। शेयर करके देखें।';

  @override
  String get docAgreementWait => 'लेने वाले के पक्का करते ही अनुबंध बनता है।';

  @override
  String docReceiptWait(String name) {
    return '$name के किराया मिलना दर्ज करते ही आपको रसीद मिलेगी।';
  }

  @override
  String get docReceiptWaitOwner => 'रसीद बनाने के लिए किराया मिलना दर्ज करें।';

  @override
  String get docShareTextAgreement => 'हमारा Quickett किराया अनुबंध';

  @override
  String get docShareTextReceipt => 'Quickett किराये की रसीद';

  @override
  String get payoutRow => 'किराये के लिए UPI';

  @override
  String get payoutTitle => 'UPI से पैसा पाएँ';

  @override
  String get payoutBody =>
      'अपनी UPI ID डालें, लेने वाले पिकअप के दिन अपने UPI ऐप से आपको चुका सकेंगे। पैसा सीधे आपके पास आता है।';

  @override
  String get payoutOn => 'लेने वाले आपको UPI से चुका सकते हैं';

  @override
  String get payoutNoNumber =>
      'बिना मोबाइल नंबर वाली ID डालें। लेने वाले इसे देखते हैं।';

  @override
  String get payoutName => 'UPI पर आपका नाम';

  @override
  String get payoutNameHelp =>
      'जैसा आपके UPI ऐप में दिखता है, ताकि लेने वाले पहचान सकें';

  @override
  String get payoutSave => 'UPI ID सेव करें';

  @override
  String get payoutSaved => 'सेव हो गया। अब लेने वाले ऐप से चुका सकते हैं।';

  @override
  String get payoutRemove => 'UPI ID हटाएँ';

  @override
  String get payoutRemoved => 'हटा दी। लेने वाले नकद देंगे।';

  @override
  String get payoutBadUpi => 'name@okaxis जैसी UPI ID लिखें';

  @override
  String get payoutNameNeeded => 'आपके UPI ऐप में दिखने वाला नाम लिखें';

  @override
  String get payoutCash =>
      'UPI नहीं है? कोई बात नहीं। लेते समय नकद लें और चैट में दर्ज करें।';

  @override
  String get payoutSafe =>
      'अपना UPI PIN कभी न बताएँ। पैसा पाने के लिए PIN नहीं लगता।';

  @override
  String get earnTitle => 'कमाई';

  @override
  String get earnPrev => 'पिछला महीना';

  @override
  String get earnNext => 'अगला महीना';

  @override
  String get earnNone => 'इस महीने कोई किराया दर्ज नहीं';

  @override
  String earnFrom(int n) {
    return '$n किरायों से';
  }

  @override
  String get earnUpi => 'UPI से';

  @override
  String get earnCash => 'नकद';

  @override
  String get earnNote =>
      'जो किराया आपने मिला दर्ज किया, वही गिना है। डिपॉज़िट लौटाना होता है, इसलिए नहीं गिना।';

  @override
  String get earn6 => 'पिछले 6 महीने';

  @override
  String get earnUnpaid => 'किराया अभी दर्ज नहीं';

  @override
  String get earnUnpaidHint =>
      'पैसा मिल गया? चैट में दर्ज करें ताकि लेने वाले को रसीद मिले।';

  @override
  String get earnTop => 'सबसे ज़्यादा चला';

  @override
  String get earnTopNone => 'पिछले 90 दिनों में अभी कोई बुकिंग नहीं।';

  @override
  String earnBookings(int n) {
    return '90 दिनों में $n बुकिंग';
  }

  @override
  String get earnIdle => 'अभी तक किराये पर नहीं गया';

  @override
  String get earnIdleHint =>
      'बूस्ट से सामान कुछ दिन सर्च में सबसे ऊपर दिखता है।';

  @override
  String earnIdleLine(int days, int n) {
    return '$days दिन से · $n बार देखा गया';
  }

  @override
  String get earnBoosted => 'बूस्ट चालू';

  @override
  String get trustTRUSTED => 'भरोसेमंद लिस्टर';

  @override
  String get trustRISING => 'उभरते लिस्टर';

  @override
  String get trustNEW => 'नए लिस्टर';

  @override
  String get trustAbout =>
      'लेवल पाँच सीधी जाँचों से बनता है। पाँचों पूरी हों तो भरोसेमंद लिस्टर।';

  @override
  String get trustTrustedBody =>
      'ID जाँची हुई, किराये पूरे, अच्छी रेटिंग, जल्दी जवाब और Quickett पर समय। पाँचों जाँच पूरी।';

  @override
  String get trustFactId => 'Quickett ने ID जाँची';

  @override
  String get trustFactNoId => 'ID अभी जाँची नहीं गई';

  @override
  String trustFactRentals(int n) {
    return '$n किराये पूरे';
  }

  @override
  String trustFactRating(String rating, int n) {
    return '$n लोगों ने $rating रेटिंग दी';
  }

  @override
  String trustFactReply(int n) {
    return '$n% चैट का जवाब देते हैं';
  }

  @override
  String get trustChkID => 'ID जाँची हुई';

  @override
  String trustChkRENTALS(int n) {
    return '$n किराये पूरे';
  }

  @override
  String trustChkRATING(String rating, int n) {
    return '$n लोगों से $rating या ज़्यादा रेटिंग';
  }

  @override
  String trustChkREPLIES(int n) {
    return '$n% चैट का जवाब';
  }

  @override
  String trustChkMEMBER(int days) {
    return 'Quickett पर $days दिन';
  }

  @override
  String get trustDoIt => 'अभी करें';

  @override
  String get strengthTitle => 'प्रोफ़ाइल की मज़बूती';

  @override
  String strengthLeft(int n, int total) {
    return '$total में से $n पूरे। सब पूरे करें और भरोसेमंद लिस्टर बनें।';
  }

  @override
  String get strengthTrusted =>
      'आप भरोसेमंद लिस्टर हैं। लेने वालों को यह आपके सामान पर दिखता है।';

  @override
  String get you => 'आप';

  @override
  String get boostNoCredits =>
      'बूस्ट कुछ प्लान के साथ मिलते हैं। अभी आपके पास कोई बूस्ट क्रेडिट नहीं है।';

  @override
  String get earnIdleShareHint =>
      'इसे WhatsApp पर शेयर करें, ताकि आस-पास के ज़्यादा लोग इसे देखें।';

  @override
  String get phoneStepSub => 'हम देखेंगे कि आपका अकाउंट पहले से है या नहीं।';

  @override
  String get pwWelcomeBack => 'फिर से स्वागत है';

  @override
  String pwEnterFor(String number) {
    return '+91 $number का पासवर्ड डालें';
  }

  @override
  String get pwLabel => 'पासवर्ड';

  @override
  String get pwSignIn => 'साइन इन करें';

  @override
  String get pwForgot => 'पासवर्ड भूल गए?';

  @override
  String get pwShow => 'पासवर्ड दिखाएं';

  @override
  String get pwHide => 'पासवर्ड छिपाएं';

  @override
  String get signupTitle => 'अपना अकाउंट बनाएं';

  @override
  String signupSub(String number) {
    return '+91 $number यहां नया है। यह भरें, फिर नंबर जांचने के लिए OTP भेजेंगे।';
  }

  @override
  String get signupOtpNote => 'OTP जांचने के बाद ही आपका अकाउंट बनेगा।';

  @override
  String get pwCreateLabel => 'पासवर्ड बनाएं';

  @override
  String get pwConfirmLabel => 'पासवर्ड दोबारा लिखें';

  @override
  String get pwMismatch => 'दोनों पासवर्ड एक जैसे नहीं हैं';

  @override
  String get pwRuleLength => '8 से 64 अक्षर';

  @override
  String get pwRuleSpecial => 'कम से कम एक खास चिह्न, जैसे @ # \$ !';

  @override
  String get pwRuleNoPhone => 'आपका मोबाइल नंबर नहीं';

  @override
  String get newPwTitle => 'नया पासवर्ड सेट करें';

  @override
  String get firstPwTitle => 'पासवर्ड सेट करें';

  @override
  String get newPwSub =>
      'आपका नंबर जांच लिया गया है। पासवर्ड चुनें। इस अकाउंट में साइन इन बाकी फ़ोन साइन आउट हो जाएंगे।';

  @override
  String get newPwSave => 'सेव करें और साइन इन करें';

  @override
  String get pwSaved => 'पासवर्ड सेव हो गया';

  @override
  String get pwStartAgain => 'नंबर फिर से जांचें';

  @override
  String get pwBadLogin => 'मोबाइल नंबर या पासवर्ड गलत है।';

  @override
  String pwTriesLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'थोड़ी देर के लॉक से पहले $count कोशिश बाकी।',
      one: 'थोड़ी देर के लॉक से पहले 1 कोशिश बाकी।',
    );
    return '$_temp0';
  }

  @override
  String get pwLocked =>
      'बहुत बार गलत पासवर्ड। थोड़ी देर बाद कोशिश करें, या OTP से नया पासवर्ड बनाने के लिए \"पासवर्ड भूल गए?\" दबाएं।';

  @override
  String get pwAccountExists =>
      'इस नंबर का अकाउंट पहले से है। पीछे जाकर पासवर्ड से साइन इन करें।';

  @override
  String get pwNoAccount => 'इस नंबर का कोई अकाउंट नहीं है। नया अकाउंट बनाएं।';

  @override
  String get pwPhoneMismatch =>
      'OTP किसी दूसरे नंबर का था। नंबर जांचकर फिर कोशिश करें।';

  @override
  String get pwVerifyAgain => 'समय खत्म हो गया। नए OTP से नंबर जांचें।';

  @override
  String get pwWeak =>
      'थोड़ा मुश्किल पासवर्ड चुनें। Password@123 जैसे आम पासवर्ड नहीं चलेंगे।';

  @override
  String get pwWrongCurrent => 'आपका मौजूदा पासवर्ड गलत है।';

  @override
  String get pwSame => 'मौजूदा पासवर्ड से अलग पासवर्ड चुनें।';

  @override
  String get pwSecurityNote =>
      'हम आपका पासवर्ड सिर्फ़ बदले हुए रूप में रखते हैं। Quickett में कोई इसे देख नहीं सकता।';

  @override
  String get changePwTitle => 'पासवर्ड बदलें';

  @override
  String get changePwCurrent => 'मौजूदा पासवर्ड';

  @override
  String get changePwNew => 'नया पासवर्ड';

  @override
  String get changePwDone => 'पासवर्ड बदल गया। बाकी फ़ोन साइन आउट हो गए।';

  @override
  String get changePwNote =>
      'मौजूदा पासवर्ड भूल गए? साइन आउट करें और साइन-इन स्क्रीन पर \"पासवर्ड भूल गए?\" दबाएं।';

  @override
  String get calTitle => 'कब ख़ाली है';

  @override
  String get calPrev => 'पिछला महीना';

  @override
  String get calNext => 'अगला महीना';

  @override
  String get calBooked => 'बुक';

  @override
  String get calClosed => 'उपलब्ध नहीं';

  @override
  String get calFree => 'ख़ाली';

  @override
  String get calManage => 'उपलब्धता';

  @override
  String get calManageBody =>
      'जिन दिनों आपको सामान ख़ुद चाहिए, वो दिन बंद कर दें। किराएदार उन दिनों के लिए नहीं पूछ पाएंगे, और कैलेंडर पर वो \"उपलब्ध नहीं\" दिखेंगे। पहले से बुक दिन बुक ही रहेंगे।';

  @override
  String get calCloseDays => 'कुछ दिन बंद करें';

  @override
  String get calCloseHelp => 'जिन दिनों नहीं दे सकते';

  @override
  String get calCloseSave => 'बंद करें';

  @override
  String get calClosedToast => 'हो गया। वो दिन बंद हैं।';

  @override
  String get calOpenedToast => 'बुकिंग के लिए फिर खुल गया।';

  @override
  String get calClosedList => 'आपने बंद किए';

  @override
  String get calClosedNone => 'कुछ बंद नहीं है। हर ख़ाली दिन बुक हो सकता है।';

  @override
  String get calOpenAgain => 'फिर खोलें';

  @override
  String get calNoFreeDays =>
      'अगले 6 महीनों में इतने दिन लगातार ख़ाली नहीं हैं।';

  @override
  String reviewsAbout(String name) {
    return 'किराएदार $name के बारे में क्या कहते हैं';
  }

  @override
  String reviewsSeeAll(int count) {
    return 'सभी $count देखें';
  }

  @override
  String get rentAgain => 'फिर से किराए पर लें';

  @override
  String get pickupTitle => 'लेने की जगह';

  @override
  String pickupWaiting(String name) {
    return '$name बताएंगे कि सामान कहाँ से लेना है।';
  }

  @override
  String pickupAskOwner(String name) {
    return '$name को ठीक-ठीक बताएं कि सामान कहाँ से लेना है। ये सिर्फ़ आप दोनों देखेंगे।';
  }

  @override
  String get pickupShare => 'लेने की जगह बताएं';

  @override
  String get pickupOpenMaps => 'मैप में खोलें';

  @override
  String pickupOnlyYouTwo(String name) {
    return 'ये सिर्फ़ आप और $name देखते हैं। किराया ख़त्म होते ही हट जाएगा।';
  }

  @override
  String pickupSheetBody(String name) {
    return 'गेट, लैंडमार्क या दुकान लिखें। $name इसे इस किराए में देखेंगे, और कोई नहीं। फ़ोन नंबर न लिखें।';
  }

  @override
  String get pickupHint =>
      'जैसे: सेक्टर 14 मार्केट का गेट 2, केमिस्ट के बगल में';

  @override
  String get pickupPinned => 'मैप पिन जुड़ गया';

  @override
  String get pickupNoPin => 'मैप पिन नहीं (ज़रूरी नहीं)';

  @override
  String get pickupUseHere => 'मेरी जगह लें';

  @override
  String get pickupLocating => 'ढूंढ रहे हैं…';

  @override
  String get pickupLocationOff => 'लोकेशन बंद है। आप जगह लिख सकते हैं।';

  @override
  String get pickupTooShort => 'थोड़ा और लिखें ताकि वो ढूंढ सकें';

  @override
  String get pickupSave => 'किराएदार को भेजें';

  @override
  String get pickupRemove => 'लेने की जगह हटाएं';
}
