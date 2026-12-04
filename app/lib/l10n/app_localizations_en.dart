// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class LEn extends L {
  LEn([String locale = 'en']) : super(locale);

  @override
  String get appName => 'Quickett Rentals';

  @override
  String get tagline => 'Rent anything, near you';

  @override
  String get benefitFind =>
      'Find cameras, tools and more from people in your area';

  @override
  String get benefitChat => 'Talk to the owner directly on WhatsApp';

  @override
  String get benefitEarn => 'Put your unused things on rent and earn';

  @override
  String get continueWithMobile => 'Continue with mobile number';

  @override
  String get justBrowse => 'Just browse';

  @override
  String get offlineBanner => 'No internet — showing saved items';

  @override
  String get retry => 'Try again';

  @override
  String get updateTitle => 'Please update Quickett';

  @override
  String get updateBody =>
      'This version is too old to keep working. The update takes a minute.';

  @override
  String get updateButton => 'Update on Play Store';

  @override
  String get enterMobileTitle => 'Enter your mobile number';

  @override
  String get mobileHint => '10-digit mobile number';

  @override
  String get ageConsentPrefix => 'I am 18+ and agree to the ';

  @override
  String get terms => 'Terms';

  @override
  String get and => ' and ';

  @override
  String get privacyPolicy => 'Privacy Policy';

  @override
  String get ageConsentSuffix => '';

  @override
  String get sendOtp => 'Send OTP';

  @override
  String get numberNeverShown => 'Your number is never shown publicly';

  @override
  String get loginTitle => 'Sign in to Quickett';

  @override
  String get loginSub => 'One tap with Truecaller, or get a code by SMS.';

  @override
  String get truecallerContinue => 'Continue with Truecaller';

  @override
  String get truecallerNote =>
      'No OTP needed. Uses the number in your Truecaller.';

  @override
  String get orUseOtp => 'or get an OTP by SMS';

  @override
  String get truecallerFailed =>
      'Truecaller could not confirm your number. Please use OTP.';

  @override
  String get consentNeeded => 'Please tick this box to continue';

  @override
  String get orUseNumber => 'or use your mobile number';

  @override
  String get numberCheckNote =>
      'Truecaller sends a free SMS code to confirm your number.';

  @override
  String get checkingNumber => 'Checking your number';

  @override
  String codeBySms(String number) {
    return 'Truecaller sent it by SMS to +91 $number';
  }

  @override
  String get numberCheckFailed =>
      'We could not confirm your number this way. Please try again.';

  @override
  String get invalidMobile => 'Enter a valid 10-digit mobile number';

  @override
  String get tooManyAttempts => 'Please try again after 10 minutes';

  @override
  String get networkError =>
      'Could not connect. Check your internet and try again.';

  @override
  String get otpTitle => 'Enter the 6-digit code';

  @override
  String otpSentTo(Object number) {
    return 'Sent to +91 $number';
  }

  @override
  String resendIn(Object seconds) {
    return 'Resend in ${seconds}s';
  }

  @override
  String get resendCode => 'Resend code';

  @override
  String get changeNumber => 'Change number';

  @override
  String get verify => 'Verify';

  @override
  String get wrongCode => 'That code is not right. Please check the SMS.';

  @override
  String get codeExpired => 'This code has expired. Send a new one.';

  @override
  String get accountBlocked =>
      'This account has been blocked. Contact support if you think this is a mistake.';

  @override
  String get profileTitle => 'Tell us about you';

  @override
  String get yourName => 'Your name';

  @override
  String get nameHelp => 'Shown on your items as first name only';

  @override
  String get nameInvalid => 'Use letters, spaces and dots only (2–40)';

  @override
  String get yourCity => 'Your city';

  @override
  String get chooseCity => 'Choose city';

  @override
  String get continueLabel => 'Continue';

  @override
  String get searchCity => 'Search city';

  @override
  String get comingSoon => 'Coming soon';

  @override
  String comingSoonTitle(Object city) {
    return 'Quickett is not in $city yet';
  }

  @override
  String get comingSoonBody =>
      'We are opening city by city. Tap below and we will tell you the day it opens.';

  @override
  String get notifyMe => 'Notify me when it opens';

  @override
  String get waitlistDone => 'Done. We will let you know.';

  @override
  String get chooseAnotherCity => 'Choose another city';

  @override
  String get navHome => 'Home';

  @override
  String get navSearch => 'Search';

  @override
  String get navMyItems => 'My items';

  @override
  String get navSaved => 'Saved';

  @override
  String get navProfile => 'Profile';

  @override
  String get signInToContinue => 'Sign in to continue';

  @override
  String get signInSheetBody =>
      'You need an account to save items, contact owners or put things on rent.';

  @override
  String get signIn => 'Sign in';

  @override
  String get notNow => 'Not now';

  @override
  String get sessionExpired => 'Your session ended. Please sign in again.';

  @override
  String get serverDown =>
      'Our server is not responding. Please try in a minute.';

  @override
  String get searchHint => 'Search cameras, drills, sofas…';

  @override
  String get categories => 'Categories';

  @override
  String get requestBannerTitle => 'Can\'t find it?';

  @override
  String get requestBannerBody => 'Post a request and owners nearby will reply';

  @override
  String get sponsored => 'Sponsored';

  @override
  String latestIn(Object city) {
    return 'Latest in $city';
  }

  @override
  String get emptyCity => 'No items yet in this city — be the first to list';

  @override
  String get putOnRent => 'Put an item on rent';

  @override
  String get perDay => '/day';

  @override
  String get perWeek => '/week';

  @override
  String get perMonth => '/month';

  @override
  String kmAway(Object km) {
    return '$km km';
  }

  @override
  String get verified => 'Verified';

  @override
  String get filters => 'Filters';

  @override
  String get sortNearest => 'Nearest';

  @override
  String get sortNewest => 'Newest';

  @override
  String get sortPrice => 'Lowest price';

  @override
  String resultsCount(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count results',
      one: '1 result',
      zero: 'No results',
    );
    return '$_temp0';
  }

  @override
  String get noResultsTitle => 'Nothing found for this';

  @override
  String get noResultsBody => 'Try another word, or ask owners nearby.';

  @override
  String get requestThisItem => 'Request this item';

  @override
  String get area => 'Area';

  @override
  String get anyArea => 'Any area';

  @override
  String get priceRange => 'Price range (₹)';

  @override
  String get min => 'Min';

  @override
  String get max => 'Max';

  @override
  String get rentPeriod => 'Rent per';

  @override
  String get any => 'Any';

  @override
  String get day => 'Day';

  @override
  String get week => 'Week';

  @override
  String get month => 'Month';

  @override
  String get verifiedOnly => 'Verified owners only';

  @override
  String get apply => 'Apply';

  @override
  String get clear => 'Clear';

  @override
  String get deposit => 'Deposit';

  @override
  String get condition => 'Condition';

  @override
  String get condNEW => 'New';

  @override
  String get condLIKE_NEW => 'Like new';

  @override
  String get condGOOD => 'Good';

  @override
  String get condFAIR => 'Fair';

  @override
  String memberSince(Object date) {
    return 'Member since $date';
  }

  @override
  String get chatOnWhatsapp => 'Chat on WhatsApp';

  @override
  String get noLongerAvailable => 'This item is no longer available';

  @override
  String get rentedOutNow => 'Rented out right now';

  @override
  String get save => 'Save';

  @override
  String get saved => 'Saved';

  @override
  String get share => 'Share';

  @override
  String get report => 'Report';

  @override
  String get safetyTitle => 'Before you meet';

  @override
  String get openWhatsapp => 'Open WhatsApp';

  @override
  String get whatsappMissing => 'WhatsApp is not installed on this phone.';

  @override
  String get installWhatsapp => 'Get WhatsApp';

  @override
  String get contactLimit =>
      'You have contacted many owners today. Try again tomorrow.';

  @override
  String get savedEmpty => 'Tap the heart on any item to save it';

  @override
  String get remove => 'Remove';

  @override
  String get notAvailableShort => 'Not available';

  @override
  String get reportTitle => 'What is wrong?';

  @override
  String get reasonFAKE_ITEM => 'Fake item or photos';

  @override
  String get reasonADVANCE_PAYMENT => 'Asks for advance payment';

  @override
  String get reasonWRONG_PRICE => 'Wrong price';

  @override
  String get reasonOFFENSIVE => 'Offensive';

  @override
  String get reasonOTHER => 'Something else';

  @override
  String get addNote => 'Add a note (optional)';

  @override
  String get reportSent => 'Thanks for telling us. We will check it.';

  @override
  String get alreadyReported => 'You have already reported this';

  @override
  String get blockOwner => 'Block this person';

  @override
  String get blocked => 'Blocked. You will not see each other’s items.';

  @override
  String get addItemTitle => 'Put an item on rent';

  @override
  String get editItemTitle => 'Edit item';

  @override
  String get photos => 'Photos';

  @override
  String get photosHelp => '1 to 8 real photos. The first one is the cover.';

  @override
  String get addPhoto => 'Add photo';

  @override
  String get camera => 'Camera';

  @override
  String get gallery => 'Gallery';

  @override
  String get uploadFailed => 'Upload failed';

  @override
  String get title => 'Title';

  @override
  String get titleHint => 'e.g. Canon 1500D with 18-55mm lens';

  @override
  String get category => 'Category';

  @override
  String get rentPerDay => 'Rent per day (₹)';

  @override
  String get rentPerWeek => 'Rent per week (₹)';

  @override
  String get rentPerMonth => 'Rent per month (₹)';

  @override
  String get atLeastOneRent => 'Add rent per day, week or month';

  @override
  String get depositOptional => 'Deposit (₹, optional)';

  @override
  String get whatsappNumber => 'WhatsApp number';

  @override
  String get whatsappHelp =>
      'Empty = your login number. Only shared when someone taps Chat.';

  @override
  String get description => 'Description';

  @override
  String get descriptionHint =>
      'What is included, its condition, pickup details';

  @override
  String get saveDraft => 'Save draft';

  @override
  String get submit => 'Submit';

  @override
  String get titleLength => 'Title must be 8–80 characters';

  @override
  String get descLength => 'Description must be 20–1,000 characters';

  @override
  String get priceRangeError => 'Use whole rupees from 1 to 10,00,000';

  @override
  String get needPhoto => 'Add at least one photo';

  @override
  String get contactRemoved =>
      'We removed phone numbers or links from the text. People contact you through the WhatsApp button.';

  @override
  String get discardTitle => 'Leave without saving?';

  @override
  String get discardBody => 'Your changes will be lost.';

  @override
  String get leave => 'Leave';

  @override
  String get stay => 'Stay';

  @override
  String get itemLive => 'Your item is live';

  @override
  String get statusDRAFT => 'Draft';

  @override
  String get statusREVIEW => 'Under review';

  @override
  String get statusLIVE => 'Live';

  @override
  String get statusRENTED_OUT => 'Rented out';

  @override
  String get statusHIDDEN => 'Hidden';

  @override
  String get statusPENDING => 'Pending';

  @override
  String get statusAPPROVED => 'Approved';

  @override
  String get statusREJECTED => 'Rejected';

  @override
  String get edit => 'Edit';

  @override
  String get markRented => 'Mark rented';

  @override
  String get markAvailable => 'Mark available';

  @override
  String get pause => 'Pause';

  @override
  String get delete => 'Delete';

  @override
  String get boost => 'Boost';

  @override
  String get goLive => 'Go live';

  @override
  String get deleteItemTitle => 'Delete this item?';

  @override
  String get deleteItemBody => 'It will be removed from Quickett.';

  @override
  String get cancel => 'Cancel';

  @override
  String get myItemsEmpty => 'Put your first item on rent';

  @override
  String get noPlanTitle => 'No active plan';

  @override
  String get noPlanBody => 'Choose a plan so people can see your items.';

  @override
  String get choosePlan => 'Choose a plan';

  @override
  String daysLeft(num days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: '$days days left',
      one: '1 day left',
    );
    return '$_temp0';
  }

  @override
  String get renew => 'Renew';

  @override
  String get upgrade => 'Upgrade';

  @override
  String get views => 'Views';

  @override
  String get whatsappChats => 'WhatsApp chats';

  @override
  String get itemsLive => 'Items live';

  @override
  String get overLimit =>
      'Some items are in Draft because your plan limit is full.';

  @override
  String get plansTitle => 'Plans';

  @override
  String get plansSoon => 'Plans will be available soon';

  @override
  String get freePlans => 'Free offers';

  @override
  String get paidPlans => 'Plans';

  @override
  String days(Object days) {
    return '$days days';
  }

  @override
  String itemsLimit(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items',
      one: '1 item',
    );
    return '$_temp0';
  }

  @override
  String get unlimitedItems => 'Unlimited items';

  @override
  String get activate => 'Activate';

  @override
  String get activateFree => 'Activate free plan';

  @override
  String payViaUpi(Object amount) {
    return 'Pay $amount via UPI';
  }

  @override
  String get alreadyUsed => 'You have already used this offer';

  @override
  String get couponHint => 'Have a coupon?';

  @override
  String get applyCoupon => 'Apply';

  @override
  String couponSaved(Object amount) {
    return 'You save $amount';
  }

  @override
  String get total => 'Total';

  @override
  String get waitingApproval =>
      'Request sent. We will activate it after a quick check.';

  @override
  String planActive(Object date) {
    return 'Plan active till $date';
  }

  @override
  String get payTitle => 'Pay with UPI';

  @override
  String get payTo => 'Paying';

  @override
  String get upiId => 'UPI ID';

  @override
  String get amount => 'Amount';

  @override
  String get paymentFor => 'For';

  @override
  String get reference => 'Reference';

  @override
  String get openUpiApp => 'Pay with a UPI app';

  @override
  String get scanQr => 'Or scan this QR from another phone';

  @override
  String get afterPaying => 'After paying, come back and enter the UTR.';

  @override
  String get iHavePaid => 'I have paid, enter UTR';

  @override
  String get noUpiApp =>
      'No UPI app found. Scan the QR or pay to the UPI ID above.';

  @override
  String get utrTitle => 'Enter UTR';

  @override
  String get utrLabel => '12-digit UTR / reference number';

  @override
  String get utrHelp =>
      'Open your UPI app → payment history → this payment. It is called UTR, UPI Ref No. or Transaction ID.';

  @override
  String get utrInvalid => 'UTR must be exactly 12 digits';

  @override
  String get attachScreenshot => 'Attach screenshot (optional)';

  @override
  String get screenshotAttached => 'Screenshot attached';

  @override
  String get utrUsed => 'This UTR has already been used';

  @override
  String get paymentStatusTitle => 'Payment status';

  @override
  String get stepSubmitted => 'Submitted';

  @override
  String get stepChecking => 'Checking with bank statement';

  @override
  String get stepApproved => 'Approved';

  @override
  String get stepRejected => 'Not confirmed';

  @override
  String get checkingNote =>
      'We check every payment by hand, usually within 4 working hours.';

  @override
  String get submitAgain => 'Submit again';

  @override
  String get myPayments => 'My payments';

  @override
  String get boostTitle => 'Boost this item';

  @override
  String get boostBody =>
      'Boosted items show in the Sponsored row on Home for the days you choose.';

  @override
  String boostDays(Object days) {
    return '$days days';
  }

  @override
  String useCredit(Object count) {
    return 'Use boost credit ($count left)';
  }

  @override
  String get boostQueued =>
      'Boost booked. It starts as soon as a sponsored slot frees up.';

  @override
  String get boostStarted => 'Boost started';

  @override
  String boostedTill(Object date) {
    return 'Boosted till $date';
  }

  @override
  String get notificationsTitle => 'Notifications';

  @override
  String get notificationsEmpty =>
      'Nothing here yet. Payment updates and requests show up here.';

  @override
  String get markAllRead => 'Mark all read';

  @override
  String get pushAskTitle => 'Get updates?';

  @override
  String get pushAskBody =>
      'We will tell you when a payment is approved or someone needs your item. No spam.';

  @override
  String get allow => 'Allow';

  @override
  String get editProfile => 'Edit profile';

  @override
  String get startRenting => 'Start renting out';

  @override
  String get myPlan => 'My plan';

  @override
  String get language => 'Language';

  @override
  String get helpSafety => 'Help and safety';

  @override
  String get termsPrivacy => 'Terms and Privacy';

  @override
  String get deleteMyAccount => 'Delete my account';

  @override
  String get logout => 'Log out';

  @override
  String get referFriend => 'Refer a friend';

  @override
  String get requests => 'My requests';

  @override
  String get getVerified => 'Get ID verified';

  @override
  String get myShop => 'My shop page';

  @override
  String get guestProfile => 'You are browsing as a guest';

  @override
  String get deleteTitle => 'Delete your account';

  @override
  String get deleteWhat =>
      'Deleted: your profile, all your items and photos, saved items, requests, notifications, shop page and ID photo.';

  @override
  String get deleteKept =>
      'Kept: payment records needed for tax, without your name or number.';

  @override
  String get deleteTiming =>
      'Your items are hidden right away. Everything else is removed within 7 days.';

  @override
  String get deletePlanWarning => 'Your running plan ends and is not refunded.';

  @override
  String get reasonOptional => 'Reason (optional)';

  @override
  String get confirmWithOtp => 'Confirm with OTP';

  @override
  String get deleteFinal => 'Delete account';

  @override
  String get deleteStarted => 'Deletion started. You have been logged out.';

  @override
  String get howItWorks => 'How renting works';

  @override
  String get howItWorksBody =>
      'Find an item, chat with the owner on WhatsApp, and agree dates, rent and deposit between you. Quickett does not take any commission and does not hold money.';

  @override
  String get safetyTips => 'Safety tips';

  @override
  String get faqs => 'Questions';

  @override
  String get contactSupport => 'Contact support';

  @override
  String get grievanceOfficer => 'Grievance officer';

  @override
  String get referTitle => 'Refer a friend';

  @override
  String referBody(Object days) {
    return 'When a friend you invite buys their first plan, you get $days free days.';
  }

  @override
  String get yourCode => 'Your code';

  @override
  String get shareCode => 'Share invite';

  @override
  String rewardsEarned(Object count, Object days) {
    return '$count rewards · $days days earned';
  }

  @override
  String get haveCode => 'Got a code from a friend?';

  @override
  String get codeApplied => 'Code applied';

  @override
  String get shareCardTitle => 'Share this item';

  @override
  String get whatsappStatus => 'WhatsApp Status';

  @override
  String get copyLink => 'Copy link';

  @override
  String get more => 'More';

  @override
  String get linkCopied => 'Link copied';

  @override
  String get requestTitle => 'Request an item';

  @override
  String get requestWhat => 'What do you need?';

  @override
  String get requestWhatHint => 'e.g. DSLR for a wedding on Sunday';

  @override
  String get fromDate => 'From';

  @override
  String get toDate => 'To';

  @override
  String get post => 'Post';

  @override
  String requestPosted(Object count) {
    return 'Posted. $count owners nearby were told.';
  }

  @override
  String get requestLimit => 'You can post 5 requests a day.';

  @override
  String get requestsEmpty => 'No requests yet';

  @override
  String get replyOnWhatsapp => 'Reply on WhatsApp';

  @override
  String get nearMeAskTitle => 'Sort by distance?';

  @override
  String get nearMeAskBody =>
      'We use your approximate location (about 500 m) once to sort items. It is not saved.';

  @override
  String get useMyLocation => 'Use my location';

  @override
  String get locationDenied => 'Location is off, so we sorted by your city.';

  @override
  String get idTitle => 'Get the verified mark';

  @override
  String get idBody =>
      'Upload a clear photo of the front of a government ID. Only our senior team sees it, and it is deleted 30 days after the check. We never ask you to type the ID number.';

  @override
  String get uploadId => 'Upload ID photo';

  @override
  String get idPending => 'We are checking your ID.';

  @override
  String get idVerified => 'You are verified.';

  @override
  String idRejected(Object reason) {
    return 'Not verified: $reason';
  }

  @override
  String get shopTitle => 'Shop page';

  @override
  String get shopNeedsBusiness => 'Shop pages come with the Business plan.';

  @override
  String get shopName => 'Shop name';

  @override
  String get timings => 'Timings';

  @override
  String get about => 'About';

  @override
  String get logo => 'Logo';

  @override
  String get shopSaved => 'Shop page saved';

  @override
  String get english => 'English';

  @override
  String get hindi => 'हिंदी';

  @override
  String get somethingWrong => 'Something went wrong. Please try again.';

  @override
  String get galleryTitle => 'Component gallery';

  @override
  String get homeHeadline => 'What do you want to rent today?';

  @override
  String get requestCta => 'Request';

  @override
  String get activePlan => 'Active plan';

  @override
  String get yourPlan => 'Your plan';

  @override
  String get manage => 'Manage';

  @override
  String get listerTag => 'Lister';

  @override
  String get addNewListing => 'Add a new listing';

  @override
  String get inviteTitle => 'Invite listers, get free days';

  @override
  String get inviteBody =>
      'When a friend buys a plan with your code, you both get extra days.';

  @override
  String get skip => 'Skip';

  @override
  String get next => 'Next';

  @override
  String get getStarted => 'Get started';

  @override
  String get intro1Title => 'Rent anything, near you';

  @override
  String get intro1Body =>
      'Cameras, drills, sofas, party lights and more, from people in your own city. Use it for a day, a week or a month.';

  @override
  String get intro2Title => 'Talk to the owner directly';

  @override
  String get intro2Body =>
      'Ask, agree and meet the owner yourself. No middleman and no booking fee. Your number is never shown publicly.';

  @override
  String get intro3Title => 'Earn from things you don\'t use';

  @override
  String get intro3Body =>
      'That camera in the cupboard can pay for itself. Put it on rent in two minutes and people nearby will find it.';

  @override
  String get introAsk => 'Is the camera free on Saturday?';

  @override
  String get introReply => 'Yes! Pick it up at 10 am';

  @override
  String get introPrivate => 'Number stays private';

  @override
  String get cheerDone => 'Done';

  @override
  String get cheerPaidTitle => 'Payment approved!';

  @override
  String cheerPaidBody(String plan) {
    return '$plan is active. Your items are live for people nearby.';
  }

  @override
  String get cheerBoostBody => 'Your item is now featured at the top.';

  @override
  String get cheerSentTitle => 'Payment sent for checking';

  @override
  String get cheerSentBody =>
      'We match it with the bank statement, usually within a few hours.';

  @override
  String get cheerPlanTitle => 'Plan active!';

  @override
  String get cheerWelcome => 'You\'re all set';

  @override
  String get cheerWelcomeBody =>
      'Have a look at what people near you have put on rent.';

  @override
  String get cheerIdTitle => 'ID sent';

  @override
  String get cheerIdBody =>
      'We\'ll add the verified mark once our team checks it.';

  @override
  String get cheerRequestTitle => 'Request posted';

  @override
  String get cheerReviewTitle => 'Sent for review';

  @override
  String get noPaymentsYet =>
      'No payments yet. When you buy a plan or a boost, it shows up here with its status.';

  @override
  String get greetMorning => 'Good morning';

  @override
  String get greetAfternoon => 'Good afternoon';

  @override
  String get greetEvening => 'Good evening';

  @override
  String get searchFor => 'Search ';

  @override
  String get chatInApp => 'Chat';

  @override
  String get chatsTitle => 'Chats';

  @override
  String get chatsEmpty =>
      'No chats yet. Open an item and tap Chat to ask the owner anything.';

  @override
  String get chatHint => 'Message';

  @override
  String get chatTyping => 'typing…';

  @override
  String get chatToday => 'Today';

  @override
  String get chatYesterday => 'Yesterday';

  @override
  String get chatCantReply => 'You can\'t reply to this chat.';

  @override
  String get chatYouBlocked => 'You blocked this person.';

  @override
  String get chatNumberBlocked =>
      'Mobile numbers can\'t be sent in chat. Keep the conversation here, it keeps both of you safe.';

  @override
  String get chatScamWarn =>
      'Careful: this asks for money in advance. Never pay before you see the item.';

  @override
  String get chatSafety =>
      'Talk and agree on everything here. Never pay in advance before you see the item.';

  @override
  String get chatNotSent => 'Not sent. Tap to try again.';

  @override
  String get chatOlder => 'Earlier messages';

  @override
  String get chatItemGone => 'This item is no longer listed';

  @override
  String get chatYou => 'You: ';

  @override
  String get chatAsk1 => 'Is it available?';

  @override
  String get chatAsk2 => 'What\'s the final price?';

  @override
  String get chatAsk3 => 'Where can I pick it up?';

  @override
  String get chatOwner1 => 'Yes, it\'s available';

  @override
  String get chatOwner2 => 'Sorry, booked on those dates';

  @override
  String get chatOwner3 => 'When do you want to pick it up?';

  @override
  String chatAbout(String item) {
    return 'About $item';
  }

  @override
  String get chatOffline => 'Connecting…';

  @override
  String get chatNoName => 'Quickett user';

  @override
  String get whatsappShort => 'WhatsApp';

  @override
  String get rentSendDates => 'Send rental dates';

  @override
  String get rentDatesTitle => 'Rental dates';

  @override
  String get rentPickDates => 'Pick dates';

  @override
  String get rentAmount => 'Total rent (₹)';

  @override
  String get rentAmountHint => 'Leave empty to use your rates';

  @override
  String get rentDeposit => 'Deposit (₹)';

  @override
  String get rentNote => 'Note (optional)';

  @override
  String get rentNoteHint => 'Pickup time, what\'s included…';

  @override
  String rentSend(String name) {
    return 'Send to $name';
  }

  @override
  String rentStatusPROPOSED(String name) {
    return 'Waiting for $name to confirm';
  }

  @override
  String rentStatusPROPOSEDSeeker(String name) {
    return '$name sent these dates';
  }

  @override
  String get rentStatusCONFIRMED => 'Confirmed';

  @override
  String get rentStatusACTIVE => 'With the renter';

  @override
  String get rentStatusRETURNED => 'Returned';

  @override
  String get rentStatusDECLINED => 'Not accepted';

  @override
  String get rentStatusCANCELLED => 'Cancelled';

  @override
  String get rentStatusEXPIRED => 'Expired';

  @override
  String rentDays(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n days',
      one: '1 day',
    );
    return '$_temp0';
  }

  @override
  String rentRentLine(String rent, String deposit) {
    return 'Rent $rent · Deposit $deposit';
  }

  @override
  String get rentConfirm => 'Confirm';

  @override
  String get rentDecline => 'Not now';

  @override
  String get rentCancel => 'Cancel rental';

  @override
  String get rentHandover => 'Hand over';

  @override
  String get rentMarkReturned => 'Mark returned';

  @override
  String rentRate(String name) {
    return 'Rate $name';
  }

  @override
  String get rentHandoverTitle => 'Hand over the item';

  @override
  String get rentReturnTitle => 'Item returned';

  @override
  String get rentPhotos => 'Photos of the item (up to 4)';

  @override
  String rentPhotosHelp(String name) {
    return 'Only you and $name can see these. They help if there is a disagreement later.';
  }

  @override
  String get rentAddPhoto => 'Add photo';

  @override
  String get rentConditionHint => 'Condition, what\'s included…';

  @override
  String get rentDone => 'Done';

  @override
  String rentRateTitle(String name) {
    return 'How was it with $name?';
  }

  @override
  String get rentRateHint => 'A few words for the next person (optional)';

  @override
  String get rentRateSend => 'Send rating';

  @override
  String get rentYourRating => 'Your rating';

  @override
  String rentTheirRating(String name) {
    return '$name rated you';
  }

  @override
  String get rentHandedNote => 'Handed over';

  @override
  String get rentReturnedNote => 'Returned';

  @override
  String get rentConfirmedToast => 'Rental confirmed';

  @override
  String get myRentals => 'My rentals';

  @override
  String get myRentalsEmpty =>
      'No rentals yet. When you agree dates in a chat, they show up here.';

  @override
  String reviewsTitle(String name) {
    return 'Ratings for $name';
  }

  @override
  String get reviewsEmpty => 'No ratings yet.';

  @override
  String reviewsCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n ratings',
      one: '1 rating',
    );
    return '$_temp0';
  }

  @override
  String reviewAsRenter(String item) {
    return 'rented $item';
  }

  @override
  String reviewAsOwner(String item) {
    return 'rented out $item';
  }

  @override
  String get noRatingsYet => 'New on Quickett';

  @override
  String get bookedTitle => 'Booked dates';

  @override
  String get bookedNone => 'Free for the next few months';

  @override
  String bookedFrom(String start, String end) {
    return '$start – $end';
  }

  @override
  String get itemRentFor => 'Rent for';

  @override
  String itemPeriod(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n Days',
      one: '1 Day',
    );
    return '$_temp0';
  }

  @override
  String get itemPickStart => 'Pick a start date';

  @override
  String get itemChangeDates => 'Tap to change dates';

  @override
  String get itemRefundable => 'Refundable deposit';

  @override
  String itemBook(String amount) {
    return 'Book $amount';
  }

  @override
  String get itemBookPlain => 'Book';

  @override
  String itemRentals(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count rentals',
      one: '1 rental',
      zero: 'no rentals yet',
    );
    return '$_temp0';
  }

  @override
  String get itemOnlyYou => 'Only you can see these numbers';

  @override
  String get itemViews => 'Views';

  @override
  String get itemChats => 'Chats';

  @override
  String get itemWaTaps => 'WhatsApp taps';

  @override
  String get itemVerifiedLister => 'Verified lister';

  @override
  String get itemLister => 'Lister';

  @override
  String get chatAboutSeeker => 'You are chatting about this item';

  @override
  String chatAboutOwner(String name) {
    return '$name is asking about your item';
  }

  @override
  String chatAskedDates(String dates) {
    return 'Asked for $dates';
  }

  @override
  String get itemWeek => '1 Week';

  @override
  String get policyTitle => 'We updated our privacy policy';

  @override
  String get policyBody =>
      'Please read what changed and accept to keep using Quickett.';

  @override
  String get policyPoint1 =>
      'We keep a record of what you do in the app (sign in, searches, items you open or save) for 180 days, to stop fraud and help you.';

  @override
  String get policyPoint2 =>
      'Your chats stay private. Our team can read a chat only if one of you reports the other, and every read is logged.';

  @override
  String get policyRead => 'Read the full policy';

  @override
  String get policyAccept => 'I agree, continue';

  @override
  String get policySignOut => 'Sign out instead';

  @override
  String get issueReport => 'Report a problem';

  @override
  String get checkYouOk => 'You checked it at pickup: all good';

  @override
  String get checkYouProblem => 'You found a problem at pickup';

  @override
  String checkTheyOk(String name) {
    return '$name checked it at pickup: all good';
  }

  @override
  String checkTheyProblem(String name) {
    return '$name found a problem at pickup';
  }

  @override
  String get condOk => 'Same as before';

  @override
  String get condDamage => 'Damaged';

  @override
  String get condMissing => 'Something missing';

  @override
  String depositBack(String amount) {
    return '$amount deposit given back';
  }

  @override
  String depositKept(String amount) {
    return '$amount deposit not given back yet';
  }

  @override
  String get photosRemoved =>
      'Photos were removed 90 days after this rental ended.';

  @override
  String get checkThanks => 'Thanks. Enjoy using it!';

  @override
  String get checkTitle => 'Got it? Check it now';

  @override
  String checkBody(String name) {
    return 'Compare it with $name\'s handover photos. If something is off, tell us within 48 hours.';
  }

  @override
  String get checkOk => 'All good';

  @override
  String get checkProblem => 'Something\'s wrong';

  @override
  String get issueDAMAGE => 'It came back damaged';

  @override
  String get issueNOT_RETURNED => 'Not returned yet';

  @override
  String get issueNOT_AS_SHOWN => 'Not as shown in the photos';

  @override
  String get issueDEPOSIT_NOT_RETURNED => 'Deposit not given back';

  @override
  String issueYou(String kind) {
    return 'You reported: $kind';
  }

  @override
  String issueThem(String name, String kind) {
    return '$name reported: $kind';
  }

  @override
  String get issueOpen => 'Our team is looking into it and may call you both.';

  @override
  String issueSorted(String note) {
    return 'Sorted: $note';
  }

  @override
  String rentPhotosMin(int n) {
    return 'Add at least $n photos';
  }

  @override
  String get returnPhotoNeeded => 'Add a photo that shows the problem';

  @override
  String get returnNoteNeeded => 'Say in a few words what\'s wrong';

  @override
  String get depositAnswerNeeded => 'Say whether you gave the deposit back';

  @override
  String handoverHelp(String name) {
    return 'Take photos from the front and of any old marks or scratches. Only you, $name and our team (if there\'s a problem) can see them.';
  }

  @override
  String returnHelp(String name) {
    return 'Check the item before $name leaves. Photos help if there\'s a disagreement later.';
  }

  @override
  String get returnHow => 'How did it come back?';

  @override
  String returnProblemHelp(String name) {
    return 'We\'ll open a problem and tell $name. As per our Terms, the renter pays for damage or loss.';
  }

  @override
  String photoCount(int n) {
    return '$n of 4';
  }

  @override
  String photoCountMin(int n, int min) {
    return '$n of 4 · at least $min';
  }

  @override
  String get returnWhatWrong => 'What\'s wrong?';

  @override
  String get returnWhatWrongHint =>
      'e.g. lens cap missing, scratch on the side';

  @override
  String depositQ(String amount) {
    return 'Did you give back the $amount deposit?';
  }

  @override
  String get depositYes => 'Yes, given back';

  @override
  String get depositNo => 'Not yet';

  @override
  String get depositNoHelp =>
      'Keep it only to cover damage or loss, and settle it through our team.';

  @override
  String get checkSheetTitle => 'What\'s wrong?';

  @override
  String checkSheetHelp(String name) {
    return 'Add a photo and a few words. $name and our team will see it.';
  }

  @override
  String get issueHelp =>
      'Our team sees the photos from both sides and calls if needed.';

  @override
  String get issueNoteMin => 'Write at least 10 characters';

  @override
  String get checkHint => 'e.g. screen has a crack that wasn\'t in the photos';

  @override
  String get issueHint => 'What happened, and when?';

  @override
  String get issueTermsNote =>
      'Loss or damage is paid by the renter as agreed through Quickett (Terms, section 5).';

  @override
  String get issueSent => 'Sent. Our team will look into it.';

  @override
  String get issueSend => 'Send';

  @override
  String get dueToday => 'Due back today';

  @override
  String dueLate(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: '$days days late',
      one: '1 day late',
    );
    return '$_temp0';
  }

  @override
  String dueOwner(String name, String item) {
    return '$name returns your $item';
  }

  @override
  String dueSeeker(String item, String name) {
    return 'Return $item to $name';
  }

  @override
  String get recentTitle => 'You looked at';

  @override
  String get similarTitle => 'Similar items nearby';

  @override
  String get reply10m => 'Usually replies in 10 minutes';

  @override
  String get reply1h => 'Usually replies within an hour';

  @override
  String get replyFewHours => 'Usually replies in a few hours';

  @override
  String get replyDay => 'Usually replies within a day';

  @override
  String alertUpTo(String amount) {
    return 'up to $amount';
  }

  @override
  String get alertVerified => 'verified listers';

  @override
  String get alertNeedFilter => 'Type what you want or pick a category first';

  @override
  String get alertSaved => 'Done. We\'ll tell you when one is listed.';

  @override
  String get alertTitle => 'Tell me when one is listed';

  @override
  String alertBody(String city) {
    return 'We\'ll send a notification when a new item like this is listed in $city. Lasts 90 days, at most 5 a day.';
  }

  @override
  String get alertVerifiedOnly => 'Only from ID-verified listers';

  @override
  String get alertSave => 'Turn on alert';

  @override
  String get alertStrip => 'Want more choice? Get an alert';

  @override
  String get alertStripEmpty => 'Tell me when one is listed';

  @override
  String get alertStripSub => 'We\'ll notify you about new items';

  @override
  String get alertsTitle => 'My alerts';

  @override
  String get alertsEmpty =>
      'No alerts yet. Search for something and tap \"Tell me when one is listed\".';

  @override
  String get alertsSearch => 'Search';

  @override
  String get alertsHelp =>
      'You get a notification when a new item matches. Alerts end on their own after 90 days.';

  @override
  String get alertNoMatches => 'nothing new yet';

  @override
  String alertMatches(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n matches',
      one: '1 match',
    );
    return '$_temp0';
  }

  @override
  String alertUntil(String date) {
    return 'until $date';
  }

  @override
  String get alertDeleted => 'Alert deleted';

  @override
  String get depositRequired => 'Security deposit (₹)';

  @override
  String get depositMin => 'At least ₹100';

  @override
  String get depositExplain =>
      'Take it at handover and give it back when the item returns fine. It covers you if something breaks.';

  @override
  String depositSuggest(String amount) {
    return 'Most people ask about $amount for this rent. Use it';
  }

  @override
  String get agrTitle => 'Rental agreement';

  @override
  String agrIntro(String name) {
    return 'Read this before you confirm. You and $name both get it as a PDF.';
  }

  @override
  String get agrItem => 'Item';

  @override
  String get agrDates => 'Dates';

  @override
  String get agrRent => 'Rent';

  @override
  String get agrLister => 'Lister';

  @override
  String get agrRenter => 'Renter';

  @override
  String get agrRef => 'Booking';

  @override
  String get agrTerms => 'What you both agree to';

  @override
  String agrVersion(String version) {
    return 'Agreement version $version';
  }

  @override
  String get agrCheck => 'I have read this rental agreement and I agree to it';

  @override
  String get agrConfirm => 'Agree and confirm';

  @override
  String get agrNeedTick => 'Tick the box to agree first';

  @override
  String agrDoneBody(String dates) {
    return '$dates. The agreement PDF is ready in the chat.';
  }

  @override
  String get payTitleBlock => 'PAYMENT';

  @override
  String get payRent => 'Rent';

  @override
  String get payDeposit => 'Deposit (refundable)';

  @override
  String get methodUpi => 'UPI';

  @override
  String get methodCash => 'cash';

  @override
  String get payStDue => 'Not paid yet';

  @override
  String payStReceived(String method) {
    return 'You got it · $method';
  }

  @override
  String payStGotIt(String name, String method) {
    return '$name got it · $method';
  }

  @override
  String payStClaimed(String name) {
    return '$name says they paid by UPI. Check your UPI app.';
  }

  @override
  String payStClaimedRef(String name, String last4) {
    return '$name says they paid by UPI, ref ending $last4. Check your UPI app.';
  }

  @override
  String payStWaiting(String name) {
    return 'Paid. Waiting for $name to confirm';
  }

  @override
  String get payStNotYou => 'You said it hasn\'t reached you';

  @override
  String payStNotThem(String name) {
    return '$name hasn\'t got this yet. Check your UPI app or ask in the chat.';
  }

  @override
  String get payGotIt => 'Got it';

  @override
  String get payNotGot => 'Not received';

  @override
  String get payMarkReceived => 'Mark as received';

  @override
  String payHowPaid(String name, String amount) {
    return 'How did $name pay $amount?';
  }

  @override
  String get payMarkHint =>
      'Only mark it once the money is with you. The renter gets a receipt for the rent.';

  @override
  String get payGotCash => 'In cash';

  @override
  String get payGotUpi => 'By UPI';

  @override
  String get payMarked => 'Marked as received';

  @override
  String get payReceiptMade => 'Marked as received. The receipt is ready.';

  @override
  String payNow(String name) {
    return 'Pay $name';
  }

  @override
  String payFromDay(String date) {
    return 'You can pay from $date, the day before pickup.';
  }

  @override
  String paySheetTitle(String name) {
    return 'Pay $name';
  }

  @override
  String payDirect(String name) {
    return 'The money goes straight to $name. Quickett doesn\'t hold it or take a cut.';
  }

  @override
  String payNoUpi(String name) {
    return '$name hasn\'t added a UPI ID yet. Pay in cash at pickup, or ask for it in the chat.';
  }

  @override
  String get payCopyUpi => 'Copy UPI ID';

  @override
  String get payUpiCopied => 'UPI ID copied';

  @override
  String payByUpi(String amount) {
    return 'Pay $amount by UPI';
  }

  @override
  String get payAfter =>
      'Done in your UPI app? Tell us here so the lister can check it.';

  @override
  String get payUtrOptional => 'UPI reference (optional)';

  @override
  String get payUtrHelp => '12 digits, in the payment details of your UPI app';

  @override
  String payIPaid(String amount) {
    return 'I\'ve paid $amount';
  }

  @override
  String get payOpenAgain => 'Open UPI app again';

  @override
  String get payShowQr => 'Show QR';

  @override
  String get payHideQr => 'Hide QR';

  @override
  String get payClaimSentTitle => 'Sent';

  @override
  String payClaimSent(String name) {
    return '$name will confirm once they see it in their account.';
  }

  @override
  String payCashInfo(String name) {
    return 'Paying cash? Hand it to $name at pickup. They mark it received here and you get the receipt.';
  }

  @override
  String get docAgreement => 'Agreement';

  @override
  String get docReceipt => 'Rent receipt';

  @override
  String get docPdf => 'PDF · tap to share';

  @override
  String get docNotYet => 'Not ready yet';

  @override
  String docAgreementAbout(String ref) {
    return 'Booking $ref, agreed to in the app by the renter.';
  }

  @override
  String docReceiptAbout(String no) {
    return 'Receipt $no. The money went to the lister directly.';
  }

  @override
  String get docShare => 'Share on WhatsApp';

  @override
  String get docOpen => 'Open PDF';

  @override
  String get docCantOpen => 'Couldn\'t open the PDF. Try sharing it instead.';

  @override
  String get docAgreementWait =>
      'The agreement is made when the renter confirms.';

  @override
  String docReceiptWait(String name) {
    return 'You get the receipt once $name marks the rent received.';
  }

  @override
  String get docReceiptWaitOwner =>
      'Mark the rent as received to make the receipt.';

  @override
  String get docShareTextAgreement => 'Our Quickett rental agreement';

  @override
  String get docShareTextReceipt => 'Quickett rent receipt';

  @override
  String get payoutRow => 'UPI for rent';

  @override
  String get payoutTitle => 'Get paid by UPI';

  @override
  String get payoutBody =>
      'Add your UPI ID and renters can pay you from their UPI app on pickup day. The money comes straight to you.';

  @override
  String get payoutOn => 'Renters can pay you by UPI';

  @override
  String get payoutNoNumber =>
      'Use one without your mobile number. Renters see this ID.';

  @override
  String get payoutName => 'Name on your UPI';

  @override
  String get payoutNameHelp =>
      'As your UPI app shows it, so renters know it\'s you';

  @override
  String get payoutSave => 'Save UPI ID';

  @override
  String get payoutSaved => 'Saved. Renters can now pay you in the app.';

  @override
  String get payoutRemove => 'Remove UPI ID';

  @override
  String get payoutRemoved => 'Removed. Renters will pay you in cash.';

  @override
  String get payoutBadUpi => 'Type a UPI ID like name@okaxis';

  @override
  String get payoutNameNeeded => 'Type the name your UPI app shows';

  @override
  String get payoutCash =>
      'No UPI? That\'s fine. Take cash at pickup and mark it received in the chat.';

  @override
  String get payoutSafe =>
      'Never share your UPI PIN. You don\'t need a PIN to receive money.';

  @override
  String get earnTitle => 'Earnings';

  @override
  String get earnPrev => 'Previous month';

  @override
  String get earnNext => 'Next month';

  @override
  String get earnNone => 'No rent marked received this month';

  @override
  String earnFrom(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'from $n rentals',
      one: 'from 1 rental',
    );
    return '$_temp0';
  }

  @override
  String get earnUpi => 'By UPI';

  @override
  String get earnCash => 'In cash';

  @override
  String get earnNote =>
      'Counts rent you marked as received. Deposits are given back, so they\'re not counted.';

  @override
  String get earn6 => 'Last 6 months';

  @override
  String get earnUnpaid => 'Rent not marked yet';

  @override
  String get earnUnpaidHint =>
      'Got the money? Mark it in the chat so the renter gets the receipt.';

  @override
  String get earnTop => 'Rented most';

  @override
  String get earnTopNone => 'No bookings in the last 90 days yet.';

  @override
  String earnBookings(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n bookings in 90 days',
      one: '1 booking in 90 days',
    );
    return '$_temp0';
  }

  @override
  String get earnIdle => 'Never rented yet';

  @override
  String get earnIdleHint =>
      'A boost puts the item at the top of search for a few days.';

  @override
  String earnIdleLine(int days, int n) {
    return 'Listed $days days · $n views';
  }

  @override
  String get earnBoosted => 'Boosted';

  @override
  String get trustTRUSTED => 'Trusted lister';

  @override
  String get trustRISING => 'Rising lister';

  @override
  String get trustNEW => 'New lister';

  @override
  String get trustAbout =>
      'Levels come from five plain checks. All five makes a Trusted lister.';

  @override
  String get trustTrustedBody =>
      'ID checked, rentals done, good ratings, quick replies and time on Quickett. All five checks done.';

  @override
  String get trustFactId => 'ID verified by Quickett';

  @override
  String get trustFactNoId => 'ID not verified yet';

  @override
  String trustFactRentals(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n rentals completed',
      one: '1 rental completed',
      zero: 'No rentals completed yet',
    );
    return '$_temp0';
  }

  @override
  String trustFactRating(String rating, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Rated $rating by $n renters',
      one: 'Rated $rating by 1 renter',
    );
    return '$_temp0';
  }

  @override
  String trustFactReply(int n) {
    return 'Replies to $n% of chats';
  }

  @override
  String get trustChkID => 'ID verified';

  @override
  String trustChkRENTALS(int n) {
    return '$n rentals completed';
  }

  @override
  String trustChkRATING(String rating, int n) {
    return 'Rated $rating or more by $n renters';
  }

  @override
  String trustChkREPLIES(int n) {
    return 'Replies to $n% of chats';
  }

  @override
  String trustChkMEMBER(int days) {
    return '$days days on Quickett';
  }

  @override
  String get trustDoIt => 'Do it';

  @override
  String get strengthTitle => 'Profile strength';

  @override
  String strengthLeft(int n, int total) {
    return '$n of $total done. Finish all to become a Trusted lister.';
  }

  @override
  String get strengthTrusted =>
      'You\'re a Trusted lister. Renters see this on your items.';

  @override
  String get you => 'You';

  @override
  String get boostNoCredits =>
      'Boosts come with some plans. You have no boost credits right now.';

  @override
  String get earnIdleShareHint =>
      'Share it on WhatsApp so more people nearby see it.';

  @override
  String get phoneStepSub => 'We will check if you already have an account.';

  @override
  String get pwWelcomeBack => 'Welcome back';

  @override
  String pwEnterFor(String number) {
    return 'Enter the password for +91 $number';
  }

  @override
  String get pwLabel => 'Password';

  @override
  String get pwSignIn => 'Sign in';

  @override
  String get pwForgot => 'Forgot password?';

  @override
  String get pwShow => 'Show password';

  @override
  String get pwHide => 'Hide password';

  @override
  String get signupTitle => 'Create your account';

  @override
  String signupSub(String number) {
    return '+91 $number is new here. Fill this in, then we will send an OTP to check the number.';
  }

  @override
  String get signupOtpNote =>
      'Your account is made only after the OTP is checked.';

  @override
  String get pwCreateLabel => 'Create a password';

  @override
  String get pwConfirmLabel => 'Type the password again';

  @override
  String get pwMismatch => 'The two passwords do not match';

  @override
  String get pwRuleLength => '8 to 64 characters';

  @override
  String get pwRuleSpecial => 'At least one special character, like @ # \$ !';

  @override
  String get pwRuleNoPhone => 'Not your mobile number';

  @override
  String get newPwTitle => 'Set a new password';

  @override
  String get firstPwTitle => 'Set a password';

  @override
  String get newPwSub =>
      'Your number is checked. Pick a password. Any other phone signed in to this account will be signed out.';

  @override
  String get newPwSave => 'Save and sign in';

  @override
  String get pwSaved => 'Password saved';

  @override
  String get pwStartAgain => 'Check my number again';

  @override
  String get pwBadLogin => 'The mobile number or password is wrong.';

  @override
  String pwTriesLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count tries left before a short lock.',
      one: '1 try left before a short lock.',
    );
    return '$_temp0';
  }

  @override
  String get pwLocked =>
      'Too many wrong passwords. Try again later, or tap \"Forgot password?\" to set a new one with an OTP.';

  @override
  String get pwAccountExists =>
      'This number already has an account. Go back and sign in with your password.';

  @override
  String get pwNoAccount =>
      'There is no account with this number. Sign up instead.';

  @override
  String get pwPhoneMismatch =>
      'The OTP was for a different number. Check the number and try again.';

  @override
  String get pwVerifyAgain => 'Time ran out. Check your number with a new OTP.';

  @override
  String get pwWeak =>
      'Pick a harder password. Common ones like Password@123 are not allowed.';

  @override
  String get pwWrongCurrent => 'Your current password is wrong.';

  @override
  String get pwSame => 'Pick a password different from the current one.';

  @override
  String get pwSecurityNote =>
      'We keep only a scrambled form of your password. Nobody at Quickett can see it.';

  @override
  String get changePwTitle => 'Change password';

  @override
  String get changePwCurrent => 'Current password';

  @override
  String get changePwNew => 'New password';

  @override
  String get changePwDone => 'Password changed. Other phones are signed out.';

  @override
  String get changePwNote =>
      'Forgot the current one? Sign out and tap \"Forgot password?\" on the sign-in screen.';

  @override
  String get calTitle => 'When it\'s free';

  @override
  String get calPrev => 'Previous month';

  @override
  String get calNext => 'Next month';

  @override
  String get calBooked => 'Booked';

  @override
  String get calClosed => 'Not available';

  @override
  String get calFree => 'Free';

  @override
  String get calManage => 'Availability';

  @override
  String get calManageBody =>
      'Close the days you need the item yourself. Renters can\'t ask for those days, and the calendar on your item shows them as not available. Days already booked stay booked.';

  @override
  String get calCloseDays => 'Close some days';

  @override
  String get calCloseHelp => 'Days you can\'t lend it';

  @override
  String get calCloseSave => 'Close';

  @override
  String get calClosedToast => 'Done. Those days are closed.';

  @override
  String get calOpenedToast => 'Open again for bookings.';

  @override
  String get calClosedList => 'Closed by you';

  @override
  String get calClosedNone => 'Nothing closed. Every free day can be booked.';

  @override
  String get calOpenAgain => 'Open again';

  @override
  String get calNoFreeDays =>
      'No free days in the next 6 months for this length.';

  @override
  String reviewsAbout(String name) {
    return 'What renters say about $name';
  }

  @override
  String reviewsSeeAll(int count) {
    return 'See all $count';
  }

  @override
  String get rentAgain => 'Rent again';

  @override
  String get pickupTitle => 'Pickup point';

  @override
  String pickupWaiting(String name) {
    return '$name will share where to collect it.';
  }

  @override
  String pickupAskOwner(String name) {
    return 'Tell $name exactly where to collect it. Only the two of you see this.';
  }

  @override
  String get pickupShare => 'Share pickup point';

  @override
  String get pickupOpenMaps => 'Open in Maps';

  @override
  String pickupOnlyYouTwo(String name) {
    return 'Only you and $name see this. It goes away when the rental ends.';
  }

  @override
  String pickupSheetBody(String name) {
    return 'Write the gate, landmark or shop. $name sees it in this rental; nobody else does. Please don\'t add phone numbers.';
  }

  @override
  String get pickupHint =>
      'e.g. Gate 2 of Sector 14 market, next to the chemist';

  @override
  String get pickupPinned => 'Exact pin added';

  @override
  String get pickupNoPin => 'No map pin (optional)';

  @override
  String get pickupUseHere => 'Use where I am';

  @override
  String get pickupLocating => 'Finding…';

  @override
  String get pickupLocationOff =>
      'Location is off. You can still write the place.';

  @override
  String get pickupTooShort => 'Write a little more so they can find it';

  @override
  String get pickupSave => 'Share with renter';

  @override
  String get pickupRemove => 'Remove pickup point';
}
