import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_hi.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of L
/// returned by `L.of(context)`.
///
/// Applications need to include `L.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: L.localizationsDelegates,
///   supportedLocales: L.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the L.supportedLocales
/// property.
abstract class L {
  L(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static L of(BuildContext context) {
    return Localizations.of<L>(context, L)!;
  }

  static const LocalizationsDelegate<L> delegate = _LDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('hi'),
  ];

  /// No description provided for @appName.
  ///
  /// In en, this message translates to:
  /// **'Quickett Rentals'**
  String get appName;

  /// No description provided for @tagline.
  ///
  /// In en, this message translates to:
  /// **'Rent anything, near you'**
  String get tagline;

  /// No description provided for @benefitFind.
  ///
  /// In en, this message translates to:
  /// **'Find cameras, tools and more from people in your area'**
  String get benefitFind;

  /// No description provided for @benefitChat.
  ///
  /// In en, this message translates to:
  /// **'Talk to the owner directly on WhatsApp'**
  String get benefitChat;

  /// No description provided for @benefitEarn.
  ///
  /// In en, this message translates to:
  /// **'Put your unused things on rent and earn'**
  String get benefitEarn;

  /// No description provided for @continueWithMobile.
  ///
  /// In en, this message translates to:
  /// **'Continue with mobile number'**
  String get continueWithMobile;

  /// No description provided for @justBrowse.
  ///
  /// In en, this message translates to:
  /// **'Just browse'**
  String get justBrowse;

  /// No description provided for @offlineBanner.
  ///
  /// In en, this message translates to:
  /// **'No internet — showing saved items'**
  String get offlineBanner;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get retry;

  /// No description provided for @updateTitle.
  ///
  /// In en, this message translates to:
  /// **'Please update Quickett'**
  String get updateTitle;

  /// No description provided for @updateBody.
  ///
  /// In en, this message translates to:
  /// **'This version is too old to keep working. The update takes a minute.'**
  String get updateBody;

  /// No description provided for @updateButton.
  ///
  /// In en, this message translates to:
  /// **'Update on Play Store'**
  String get updateButton;

  /// No description provided for @enterMobileTitle.
  ///
  /// In en, this message translates to:
  /// **'Enter your mobile number'**
  String get enterMobileTitle;

  /// No description provided for @mobileHint.
  ///
  /// In en, this message translates to:
  /// **'10-digit mobile number'**
  String get mobileHint;

  /// No description provided for @ageConsentPrefix.
  ///
  /// In en, this message translates to:
  /// **'I am 18+ and agree to the '**
  String get ageConsentPrefix;

  /// No description provided for @terms.
  ///
  /// In en, this message translates to:
  /// **'Terms'**
  String get terms;

  /// No description provided for @and.
  ///
  /// In en, this message translates to:
  /// **' and '**
  String get and;

  /// No description provided for @privacyPolicy.
  ///
  /// In en, this message translates to:
  /// **'Privacy Policy'**
  String get privacyPolicy;

  /// No description provided for @ageConsentSuffix.
  ///
  /// In en, this message translates to:
  /// **''**
  String get ageConsentSuffix;

  /// No description provided for @sendOtp.
  ///
  /// In en, this message translates to:
  /// **'Send OTP'**
  String get sendOtp;

  /// No description provided for @numberNeverShown.
  ///
  /// In en, this message translates to:
  /// **'Your number is never shown publicly'**
  String get numberNeverShown;

  /// No description provided for @loginTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to Quickett'**
  String get loginTitle;

  /// No description provided for @loginSub.
  ///
  /// In en, this message translates to:
  /// **'One tap with Truecaller, or get a code by SMS.'**
  String get loginSub;

  /// No description provided for @truecallerContinue.
  ///
  /// In en, this message translates to:
  /// **'Continue with Truecaller'**
  String get truecallerContinue;

  /// No description provided for @truecallerNote.
  ///
  /// In en, this message translates to:
  /// **'No OTP needed. Uses the number in your Truecaller.'**
  String get truecallerNote;

  /// No description provided for @orUseOtp.
  ///
  /// In en, this message translates to:
  /// **'or get an OTP by SMS'**
  String get orUseOtp;

  /// No description provided for @truecallerFailed.
  ///
  /// In en, this message translates to:
  /// **'Truecaller could not confirm your number. Please use OTP.'**
  String get truecallerFailed;

  /// No description provided for @consentNeeded.
  ///
  /// In en, this message translates to:
  /// **'Please tick this box to continue'**
  String get consentNeeded;

  /// No description provided for @orUseNumber.
  ///
  /// In en, this message translates to:
  /// **'or use your mobile number'**
  String get orUseNumber;

  /// No description provided for @numberCheckNote.
  ///
  /// In en, this message translates to:
  /// **'Truecaller sends a free SMS code to confirm your number.'**
  String get numberCheckNote;

  /// No description provided for @checkingNumber.
  ///
  /// In en, this message translates to:
  /// **'Checking your number'**
  String get checkingNumber;

  /// No description provided for @codeBySms.
  ///
  /// In en, this message translates to:
  /// **'Truecaller sent it by SMS to +91 {number}'**
  String codeBySms(String number);

  /// No description provided for @numberCheckFailed.
  ///
  /// In en, this message translates to:
  /// **'We could not confirm your number this way. Please try again.'**
  String get numberCheckFailed;

  /// No description provided for @invalidMobile.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid 10-digit mobile number'**
  String get invalidMobile;

  /// No description provided for @tooManyAttempts.
  ///
  /// In en, this message translates to:
  /// **'Please try again after 10 minutes'**
  String get tooManyAttempts;

  /// No description provided for @networkError.
  ///
  /// In en, this message translates to:
  /// **'Could not connect. Check your internet and try again.'**
  String get networkError;

  /// No description provided for @otpTitle.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-digit code'**
  String get otpTitle;

  /// No description provided for @otpSentTo.
  ///
  /// In en, this message translates to:
  /// **'Sent to +91 {number}'**
  String otpSentTo(Object number);

  /// No description provided for @resendIn.
  ///
  /// In en, this message translates to:
  /// **'Resend in {seconds}s'**
  String resendIn(Object seconds);

  /// No description provided for @resendCode.
  ///
  /// In en, this message translates to:
  /// **'Resend code'**
  String get resendCode;

  /// No description provided for @changeNumber.
  ///
  /// In en, this message translates to:
  /// **'Change number'**
  String get changeNumber;

  /// No description provided for @verify.
  ///
  /// In en, this message translates to:
  /// **'Verify'**
  String get verify;

  /// No description provided for @wrongCode.
  ///
  /// In en, this message translates to:
  /// **'That code is not right. Please check the SMS.'**
  String get wrongCode;

  /// No description provided for @codeExpired.
  ///
  /// In en, this message translates to:
  /// **'This code has expired. Send a new one.'**
  String get codeExpired;

  /// No description provided for @accountBlocked.
  ///
  /// In en, this message translates to:
  /// **'This account has been blocked. Contact support if you think this is a mistake.'**
  String get accountBlocked;

  /// No description provided for @profileTitle.
  ///
  /// In en, this message translates to:
  /// **'Tell us about you'**
  String get profileTitle;

  /// No description provided for @yourName.
  ///
  /// In en, this message translates to:
  /// **'Your name'**
  String get yourName;

  /// No description provided for @nameHelp.
  ///
  /// In en, this message translates to:
  /// **'Shown on your items as first name only'**
  String get nameHelp;

  /// No description provided for @nameInvalid.
  ///
  /// In en, this message translates to:
  /// **'Use letters, spaces and dots only (2–40)'**
  String get nameInvalid;

  /// No description provided for @yourCity.
  ///
  /// In en, this message translates to:
  /// **'Your city'**
  String get yourCity;

  /// No description provided for @chooseCity.
  ///
  /// In en, this message translates to:
  /// **'Choose city'**
  String get chooseCity;

  /// No description provided for @continueLabel.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get continueLabel;

  /// No description provided for @searchCity.
  ///
  /// In en, this message translates to:
  /// **'Search city'**
  String get searchCity;

  /// No description provided for @comingSoon.
  ///
  /// In en, this message translates to:
  /// **'Coming soon'**
  String get comingSoon;

  /// No description provided for @comingSoonTitle.
  ///
  /// In en, this message translates to:
  /// **'Quickett is not in {city} yet'**
  String comingSoonTitle(Object city);

  /// No description provided for @comingSoonBody.
  ///
  /// In en, this message translates to:
  /// **'We are opening city by city. Tap below and we will tell you the day it opens.'**
  String get comingSoonBody;

  /// No description provided for @notifyMe.
  ///
  /// In en, this message translates to:
  /// **'Notify me when it opens'**
  String get notifyMe;

  /// No description provided for @waitlistDone.
  ///
  /// In en, this message translates to:
  /// **'Done. We will let you know.'**
  String get waitlistDone;

  /// No description provided for @chooseAnotherCity.
  ///
  /// In en, this message translates to:
  /// **'Choose another city'**
  String get chooseAnotherCity;

  /// No description provided for @navHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navHome;

  /// No description provided for @navSearch.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get navSearch;

  /// No description provided for @navMyItems.
  ///
  /// In en, this message translates to:
  /// **'My items'**
  String get navMyItems;

  /// No description provided for @navSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get navSaved;

  /// No description provided for @navProfile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get navProfile;

  /// No description provided for @signInToContinue.
  ///
  /// In en, this message translates to:
  /// **'Sign in to continue'**
  String get signInToContinue;

  /// No description provided for @signInSheetBody.
  ///
  /// In en, this message translates to:
  /// **'You need an account to save items, contact owners or put things on rent.'**
  String get signInSheetBody;

  /// No description provided for @signIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signIn;

  /// No description provided for @notNow.
  ///
  /// In en, this message translates to:
  /// **'Not now'**
  String get notNow;

  /// No description provided for @sessionExpired.
  ///
  /// In en, this message translates to:
  /// **'Your session ended. Please sign in again.'**
  String get sessionExpired;

  /// No description provided for @serverDown.
  ///
  /// In en, this message translates to:
  /// **'Our server is not responding. Please try in a minute.'**
  String get serverDown;

  /// No description provided for @searchHint.
  ///
  /// In en, this message translates to:
  /// **'Search cameras, drills, sofas…'**
  String get searchHint;

  /// No description provided for @categories.
  ///
  /// In en, this message translates to:
  /// **'Categories'**
  String get categories;

  /// No description provided for @requestBannerTitle.
  ///
  /// In en, this message translates to:
  /// **'Can\'t find it?'**
  String get requestBannerTitle;

  /// No description provided for @requestBannerBody.
  ///
  /// In en, this message translates to:
  /// **'Post a request and owners nearby will reply'**
  String get requestBannerBody;

  /// No description provided for @sponsored.
  ///
  /// In en, this message translates to:
  /// **'Sponsored'**
  String get sponsored;

  /// No description provided for @latestIn.
  ///
  /// In en, this message translates to:
  /// **'Latest in {city}'**
  String latestIn(Object city);

  /// No description provided for @emptyCity.
  ///
  /// In en, this message translates to:
  /// **'No items yet in this city — be the first to list'**
  String get emptyCity;

  /// No description provided for @putOnRent.
  ///
  /// In en, this message translates to:
  /// **'Put an item on rent'**
  String get putOnRent;

  /// No description provided for @perDay.
  ///
  /// In en, this message translates to:
  /// **'/day'**
  String get perDay;

  /// No description provided for @perWeek.
  ///
  /// In en, this message translates to:
  /// **'/week'**
  String get perWeek;

  /// No description provided for @perMonth.
  ///
  /// In en, this message translates to:
  /// **'/month'**
  String get perMonth;

  /// No description provided for @kmAway.
  ///
  /// In en, this message translates to:
  /// **'{km} km'**
  String kmAway(Object km);

  /// No description provided for @verified.
  ///
  /// In en, this message translates to:
  /// **'Verified'**
  String get verified;

  /// No description provided for @filters.
  ///
  /// In en, this message translates to:
  /// **'Filters'**
  String get filters;

  /// No description provided for @sortNearest.
  ///
  /// In en, this message translates to:
  /// **'Nearest'**
  String get sortNearest;

  /// No description provided for @sortNewest.
  ///
  /// In en, this message translates to:
  /// **'Newest'**
  String get sortNewest;

  /// No description provided for @sortPrice.
  ///
  /// In en, this message translates to:
  /// **'Lowest price'**
  String get sortPrice;

  /// No description provided for @resultsCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =0{No results} =1{1 result} other{{count} results}}'**
  String resultsCount(num count);

  /// No description provided for @noResultsTitle.
  ///
  /// In en, this message translates to:
  /// **'Nothing found for this'**
  String get noResultsTitle;

  /// No description provided for @noResultsBody.
  ///
  /// In en, this message translates to:
  /// **'Try another word, or ask owners nearby.'**
  String get noResultsBody;

  /// No description provided for @requestThisItem.
  ///
  /// In en, this message translates to:
  /// **'Request this item'**
  String get requestThisItem;

  /// No description provided for @area.
  ///
  /// In en, this message translates to:
  /// **'Area'**
  String get area;

  /// No description provided for @anyArea.
  ///
  /// In en, this message translates to:
  /// **'Any area'**
  String get anyArea;

  /// No description provided for @priceRange.
  ///
  /// In en, this message translates to:
  /// **'Price range (₹)'**
  String get priceRange;

  /// No description provided for @min.
  ///
  /// In en, this message translates to:
  /// **'Min'**
  String get min;

  /// No description provided for @max.
  ///
  /// In en, this message translates to:
  /// **'Max'**
  String get max;

  /// No description provided for @rentPeriod.
  ///
  /// In en, this message translates to:
  /// **'Rent per'**
  String get rentPeriod;

  /// No description provided for @any.
  ///
  /// In en, this message translates to:
  /// **'Any'**
  String get any;

  /// No description provided for @day.
  ///
  /// In en, this message translates to:
  /// **'Day'**
  String get day;

  /// No description provided for @week.
  ///
  /// In en, this message translates to:
  /// **'Week'**
  String get week;

  /// No description provided for @month.
  ///
  /// In en, this message translates to:
  /// **'Month'**
  String get month;

  /// No description provided for @verifiedOnly.
  ///
  /// In en, this message translates to:
  /// **'Verified owners only'**
  String get verifiedOnly;

  /// No description provided for @apply.
  ///
  /// In en, this message translates to:
  /// **'Apply'**
  String get apply;

  /// No description provided for @clear.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get clear;

  /// No description provided for @deposit.
  ///
  /// In en, this message translates to:
  /// **'Deposit'**
  String get deposit;

  /// No description provided for @condition.
  ///
  /// In en, this message translates to:
  /// **'Condition'**
  String get condition;

  /// No description provided for @condNEW.
  ///
  /// In en, this message translates to:
  /// **'New'**
  String get condNEW;

  /// No description provided for @condLIKE_NEW.
  ///
  /// In en, this message translates to:
  /// **'Like new'**
  String get condLIKE_NEW;

  /// No description provided for @condGOOD.
  ///
  /// In en, this message translates to:
  /// **'Good'**
  String get condGOOD;

  /// No description provided for @condFAIR.
  ///
  /// In en, this message translates to:
  /// **'Fair'**
  String get condFAIR;

  /// No description provided for @memberSince.
  ///
  /// In en, this message translates to:
  /// **'Member since {date}'**
  String memberSince(Object date);

  /// No description provided for @chatOnWhatsapp.
  ///
  /// In en, this message translates to:
  /// **'Chat on WhatsApp'**
  String get chatOnWhatsapp;

  /// No description provided for @noLongerAvailable.
  ///
  /// In en, this message translates to:
  /// **'This item is no longer available'**
  String get noLongerAvailable;

  /// No description provided for @rentedOutNow.
  ///
  /// In en, this message translates to:
  /// **'Rented out right now'**
  String get rentedOutNow;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @saved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get saved;

  /// No description provided for @share.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get share;

  /// No description provided for @report.
  ///
  /// In en, this message translates to:
  /// **'Report'**
  String get report;

  /// No description provided for @safetyTitle.
  ///
  /// In en, this message translates to:
  /// **'Before you meet'**
  String get safetyTitle;

  /// No description provided for @openWhatsapp.
  ///
  /// In en, this message translates to:
  /// **'Open WhatsApp'**
  String get openWhatsapp;

  /// No description provided for @whatsappMissing.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp is not installed on this phone.'**
  String get whatsappMissing;

  /// No description provided for @installWhatsapp.
  ///
  /// In en, this message translates to:
  /// **'Get WhatsApp'**
  String get installWhatsapp;

  /// No description provided for @contactLimit.
  ///
  /// In en, this message translates to:
  /// **'You have contacted many owners today. Try again tomorrow.'**
  String get contactLimit;

  /// No description provided for @savedEmpty.
  ///
  /// In en, this message translates to:
  /// **'Tap the heart on any item to save it'**
  String get savedEmpty;

  /// No description provided for @remove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get remove;

  /// No description provided for @notAvailableShort.
  ///
  /// In en, this message translates to:
  /// **'Not available'**
  String get notAvailableShort;

  /// No description provided for @reportTitle.
  ///
  /// In en, this message translates to:
  /// **'What is wrong?'**
  String get reportTitle;

  /// No description provided for @reasonFAKE_ITEM.
  ///
  /// In en, this message translates to:
  /// **'Fake item or photos'**
  String get reasonFAKE_ITEM;

  /// No description provided for @reasonADVANCE_PAYMENT.
  ///
  /// In en, this message translates to:
  /// **'Asks for advance payment'**
  String get reasonADVANCE_PAYMENT;

  /// No description provided for @reasonWRONG_PRICE.
  ///
  /// In en, this message translates to:
  /// **'Wrong price'**
  String get reasonWRONG_PRICE;

  /// No description provided for @reasonOFFENSIVE.
  ///
  /// In en, this message translates to:
  /// **'Offensive'**
  String get reasonOFFENSIVE;

  /// No description provided for @reasonOTHER.
  ///
  /// In en, this message translates to:
  /// **'Something else'**
  String get reasonOTHER;

  /// No description provided for @addNote.
  ///
  /// In en, this message translates to:
  /// **'Add a note (optional)'**
  String get addNote;

  /// No description provided for @reportSent.
  ///
  /// In en, this message translates to:
  /// **'Thanks for telling us. We will check it.'**
  String get reportSent;

  /// No description provided for @alreadyReported.
  ///
  /// In en, this message translates to:
  /// **'You have already reported this'**
  String get alreadyReported;

  /// No description provided for @blockOwner.
  ///
  /// In en, this message translates to:
  /// **'Block this person'**
  String get blockOwner;

  /// No description provided for @blocked.
  ///
  /// In en, this message translates to:
  /// **'Blocked. You will not see each other’s items.'**
  String get blocked;

  /// No description provided for @addItemTitle.
  ///
  /// In en, this message translates to:
  /// **'Put an item on rent'**
  String get addItemTitle;

  /// No description provided for @editItemTitle.
  ///
  /// In en, this message translates to:
  /// **'Edit item'**
  String get editItemTitle;

  /// No description provided for @photos.
  ///
  /// In en, this message translates to:
  /// **'Photos'**
  String get photos;

  /// No description provided for @photosHelp.
  ///
  /// In en, this message translates to:
  /// **'1 to 8 real photos. The first one is the cover.'**
  String get photosHelp;

  /// No description provided for @addPhoto.
  ///
  /// In en, this message translates to:
  /// **'Add photo'**
  String get addPhoto;

  /// No description provided for @camera.
  ///
  /// In en, this message translates to:
  /// **'Camera'**
  String get camera;

  /// No description provided for @gallery.
  ///
  /// In en, this message translates to:
  /// **'Gallery'**
  String get gallery;

  /// No description provided for @uploadFailed.
  ///
  /// In en, this message translates to:
  /// **'Upload failed'**
  String get uploadFailed;

  /// No description provided for @title.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get title;

  /// No description provided for @titleHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. Canon 1500D with 18-55mm lens'**
  String get titleHint;

  /// No description provided for @category.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get category;

  /// No description provided for @rentPerDay.
  ///
  /// In en, this message translates to:
  /// **'Rent per day (₹)'**
  String get rentPerDay;

  /// No description provided for @rentPerWeek.
  ///
  /// In en, this message translates to:
  /// **'Rent per week (₹)'**
  String get rentPerWeek;

  /// No description provided for @rentPerMonth.
  ///
  /// In en, this message translates to:
  /// **'Rent per month (₹)'**
  String get rentPerMonth;

  /// No description provided for @atLeastOneRent.
  ///
  /// In en, this message translates to:
  /// **'Add rent per day, week or month'**
  String get atLeastOneRent;

  /// No description provided for @depositOptional.
  ///
  /// In en, this message translates to:
  /// **'Deposit (₹, optional)'**
  String get depositOptional;

  /// No description provided for @whatsappNumber.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp number'**
  String get whatsappNumber;

  /// No description provided for @whatsappHelp.
  ///
  /// In en, this message translates to:
  /// **'Empty = your login number. Only shared when someone taps Chat.'**
  String get whatsappHelp;

  /// No description provided for @description.
  ///
  /// In en, this message translates to:
  /// **'Description'**
  String get description;

  /// No description provided for @descriptionHint.
  ///
  /// In en, this message translates to:
  /// **'What is included, its condition, pickup details'**
  String get descriptionHint;

  /// No description provided for @saveDraft.
  ///
  /// In en, this message translates to:
  /// **'Save draft'**
  String get saveDraft;

  /// No description provided for @submit.
  ///
  /// In en, this message translates to:
  /// **'Submit'**
  String get submit;

  /// No description provided for @titleLength.
  ///
  /// In en, this message translates to:
  /// **'Title must be 8–80 characters'**
  String get titleLength;

  /// No description provided for @descLength.
  ///
  /// In en, this message translates to:
  /// **'Description must be 20–1,000 characters'**
  String get descLength;

  /// No description provided for @priceRangeError.
  ///
  /// In en, this message translates to:
  /// **'Use whole rupees from 1 to 10,00,000'**
  String get priceRangeError;

  /// No description provided for @needPhoto.
  ///
  /// In en, this message translates to:
  /// **'Add at least one photo'**
  String get needPhoto;

  /// No description provided for @contactRemoved.
  ///
  /// In en, this message translates to:
  /// **'We removed phone numbers or links from the text. People contact you through the WhatsApp button.'**
  String get contactRemoved;

  /// No description provided for @discardTitle.
  ///
  /// In en, this message translates to:
  /// **'Leave without saving?'**
  String get discardTitle;

  /// No description provided for @discardBody.
  ///
  /// In en, this message translates to:
  /// **'Your changes will be lost.'**
  String get discardBody;

  /// No description provided for @leave.
  ///
  /// In en, this message translates to:
  /// **'Leave'**
  String get leave;

  /// No description provided for @stay.
  ///
  /// In en, this message translates to:
  /// **'Stay'**
  String get stay;

  /// No description provided for @itemLive.
  ///
  /// In en, this message translates to:
  /// **'Your item is live'**
  String get itemLive;

  /// No description provided for @statusDRAFT.
  ///
  /// In en, this message translates to:
  /// **'Draft'**
  String get statusDRAFT;

  /// No description provided for @statusREVIEW.
  ///
  /// In en, this message translates to:
  /// **'Under review'**
  String get statusREVIEW;

  /// No description provided for @statusLIVE.
  ///
  /// In en, this message translates to:
  /// **'Live'**
  String get statusLIVE;

  /// No description provided for @statusRENTED_OUT.
  ///
  /// In en, this message translates to:
  /// **'Rented out'**
  String get statusRENTED_OUT;

  /// No description provided for @statusHIDDEN.
  ///
  /// In en, this message translates to:
  /// **'Hidden'**
  String get statusHIDDEN;

  /// No description provided for @statusPENDING.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get statusPENDING;

  /// No description provided for @statusAPPROVED.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get statusAPPROVED;

  /// No description provided for @statusREJECTED.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get statusREJECTED;

  /// No description provided for @edit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get edit;

  /// No description provided for @markRented.
  ///
  /// In en, this message translates to:
  /// **'Mark rented'**
  String get markRented;

  /// No description provided for @markAvailable.
  ///
  /// In en, this message translates to:
  /// **'Mark available'**
  String get markAvailable;

  /// No description provided for @pause.
  ///
  /// In en, this message translates to:
  /// **'Pause'**
  String get pause;

  /// No description provided for @delete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get delete;

  /// No description provided for @boost.
  ///
  /// In en, this message translates to:
  /// **'Boost'**
  String get boost;

  /// No description provided for @goLive.
  ///
  /// In en, this message translates to:
  /// **'Go live'**
  String get goLive;

  /// No description provided for @deleteItemTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete this item?'**
  String get deleteItemTitle;

  /// No description provided for @deleteItemBody.
  ///
  /// In en, this message translates to:
  /// **'It will be removed from Quickett.'**
  String get deleteItemBody;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @myItemsEmpty.
  ///
  /// In en, this message translates to:
  /// **'Put your first item on rent'**
  String get myItemsEmpty;

  /// No description provided for @noPlanTitle.
  ///
  /// In en, this message translates to:
  /// **'No active plan'**
  String get noPlanTitle;

  /// No description provided for @noPlanBody.
  ///
  /// In en, this message translates to:
  /// **'Choose a plan so people can see your items.'**
  String get noPlanBody;

  /// No description provided for @choosePlan.
  ///
  /// In en, this message translates to:
  /// **'Choose a plan'**
  String get choosePlan;

  /// No description provided for @daysLeft.
  ///
  /// In en, this message translates to:
  /// **'{days, plural, =1{1 day left} other{{days} days left}}'**
  String daysLeft(num days);

  /// No description provided for @renew.
  ///
  /// In en, this message translates to:
  /// **'Renew'**
  String get renew;

  /// No description provided for @upgrade.
  ///
  /// In en, this message translates to:
  /// **'Upgrade'**
  String get upgrade;

  /// No description provided for @views.
  ///
  /// In en, this message translates to:
  /// **'Views'**
  String get views;

  /// No description provided for @whatsappChats.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp chats'**
  String get whatsappChats;

  /// No description provided for @itemsLive.
  ///
  /// In en, this message translates to:
  /// **'Items live'**
  String get itemsLive;

  /// No description provided for @overLimit.
  ///
  /// In en, this message translates to:
  /// **'Some items are in Draft because your plan limit is full.'**
  String get overLimit;

  /// No description provided for @plansTitle.
  ///
  /// In en, this message translates to:
  /// **'Plans'**
  String get plansTitle;

  /// No description provided for @plansSoon.
  ///
  /// In en, this message translates to:
  /// **'Plans will be available soon'**
  String get plansSoon;

  /// No description provided for @freePlans.
  ///
  /// In en, this message translates to:
  /// **'Free offers'**
  String get freePlans;

  /// No description provided for @paidPlans.
  ///
  /// In en, this message translates to:
  /// **'Plans'**
  String get paidPlans;

  /// No description provided for @days.
  ///
  /// In en, this message translates to:
  /// **'{days} days'**
  String days(Object days);

  /// No description provided for @itemsLimit.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 item} other{{count} items}}'**
  String itemsLimit(num count);

  /// No description provided for @unlimitedItems.
  ///
  /// In en, this message translates to:
  /// **'Unlimited items'**
  String get unlimitedItems;

  /// No description provided for @activate.
  ///
  /// In en, this message translates to:
  /// **'Activate'**
  String get activate;

  /// No description provided for @activateFree.
  ///
  /// In en, this message translates to:
  /// **'Activate free plan'**
  String get activateFree;

  /// No description provided for @payViaUpi.
  ///
  /// In en, this message translates to:
  /// **'Pay {amount} via UPI'**
  String payViaUpi(Object amount);

  /// No description provided for @alreadyUsed.
  ///
  /// In en, this message translates to:
  /// **'You have already used this offer'**
  String get alreadyUsed;

  /// No description provided for @couponHint.
  ///
  /// In en, this message translates to:
  /// **'Have a coupon?'**
  String get couponHint;

  /// No description provided for @applyCoupon.
  ///
  /// In en, this message translates to:
  /// **'Apply'**
  String get applyCoupon;

  /// No description provided for @couponSaved.
  ///
  /// In en, this message translates to:
  /// **'You save {amount}'**
  String couponSaved(Object amount);

  /// No description provided for @total.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get total;

  /// No description provided for @waitingApproval.
  ///
  /// In en, this message translates to:
  /// **'Request sent. We will activate it after a quick check.'**
  String get waitingApproval;

  /// No description provided for @planActive.
  ///
  /// In en, this message translates to:
  /// **'Plan active till {date}'**
  String planActive(Object date);

  /// No description provided for @payTitle.
  ///
  /// In en, this message translates to:
  /// **'Pay with UPI'**
  String get payTitle;

  /// No description provided for @payTo.
  ///
  /// In en, this message translates to:
  /// **'Paying'**
  String get payTo;

  /// No description provided for @upiId.
  ///
  /// In en, this message translates to:
  /// **'UPI ID'**
  String get upiId;

  /// No description provided for @amount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get amount;

  /// No description provided for @paymentFor.
  ///
  /// In en, this message translates to:
  /// **'For'**
  String get paymentFor;

  /// No description provided for @reference.
  ///
  /// In en, this message translates to:
  /// **'Reference'**
  String get reference;

  /// No description provided for @openUpiApp.
  ///
  /// In en, this message translates to:
  /// **'Pay with a UPI app'**
  String get openUpiApp;

  /// No description provided for @scanQr.
  ///
  /// In en, this message translates to:
  /// **'Or scan this QR from another phone'**
  String get scanQr;

  /// No description provided for @afterPaying.
  ///
  /// In en, this message translates to:
  /// **'After paying, come back and enter the UTR.'**
  String get afterPaying;

  /// No description provided for @iHavePaid.
  ///
  /// In en, this message translates to:
  /// **'I have paid, enter UTR'**
  String get iHavePaid;

  /// No description provided for @noUpiApp.
  ///
  /// In en, this message translates to:
  /// **'No UPI app found. Scan the QR or pay to the UPI ID above.'**
  String get noUpiApp;

  /// No description provided for @utrTitle.
  ///
  /// In en, this message translates to:
  /// **'Enter UTR'**
  String get utrTitle;

  /// No description provided for @utrLabel.
  ///
  /// In en, this message translates to:
  /// **'12-digit UTR / reference number'**
  String get utrLabel;

  /// No description provided for @utrHelp.
  ///
  /// In en, this message translates to:
  /// **'Open your UPI app → payment history → this payment. It is called UTR, UPI Ref No. or Transaction ID.'**
  String get utrHelp;

  /// No description provided for @utrInvalid.
  ///
  /// In en, this message translates to:
  /// **'UTR must be exactly 12 digits'**
  String get utrInvalid;

  /// No description provided for @attachScreenshot.
  ///
  /// In en, this message translates to:
  /// **'Attach screenshot (optional)'**
  String get attachScreenshot;

  /// No description provided for @screenshotAttached.
  ///
  /// In en, this message translates to:
  /// **'Screenshot attached'**
  String get screenshotAttached;

  /// No description provided for @utrUsed.
  ///
  /// In en, this message translates to:
  /// **'This UTR has already been used'**
  String get utrUsed;

  /// No description provided for @paymentStatusTitle.
  ///
  /// In en, this message translates to:
  /// **'Payment status'**
  String get paymentStatusTitle;

  /// No description provided for @stepSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Submitted'**
  String get stepSubmitted;

  /// No description provided for @stepChecking.
  ///
  /// In en, this message translates to:
  /// **'Checking with bank statement'**
  String get stepChecking;

  /// No description provided for @stepApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get stepApproved;

  /// No description provided for @stepRejected.
  ///
  /// In en, this message translates to:
  /// **'Not confirmed'**
  String get stepRejected;

  /// No description provided for @checkingNote.
  ///
  /// In en, this message translates to:
  /// **'We check every payment by hand, usually within 4 working hours.'**
  String get checkingNote;

  /// No description provided for @submitAgain.
  ///
  /// In en, this message translates to:
  /// **'Submit again'**
  String get submitAgain;

  /// No description provided for @myPayments.
  ///
  /// In en, this message translates to:
  /// **'My payments'**
  String get myPayments;

  /// No description provided for @boostTitle.
  ///
  /// In en, this message translates to:
  /// **'Boost this item'**
  String get boostTitle;

  /// No description provided for @boostBody.
  ///
  /// In en, this message translates to:
  /// **'Boosted items show in the Sponsored row on Home for the days you choose.'**
  String get boostBody;

  /// No description provided for @boostDays.
  ///
  /// In en, this message translates to:
  /// **'{days} days'**
  String boostDays(Object days);

  /// No description provided for @useCredit.
  ///
  /// In en, this message translates to:
  /// **'Use boost credit ({count} left)'**
  String useCredit(Object count);

  /// No description provided for @boostQueued.
  ///
  /// In en, this message translates to:
  /// **'Boost booked. It starts as soon as a sponsored slot frees up.'**
  String get boostQueued;

  /// No description provided for @boostStarted.
  ///
  /// In en, this message translates to:
  /// **'Boost started'**
  String get boostStarted;

  /// No description provided for @boostedTill.
  ///
  /// In en, this message translates to:
  /// **'Boosted till {date}'**
  String boostedTill(Object date);

  /// No description provided for @notificationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notificationsTitle;

  /// No description provided for @notificationsEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nothing here yet. Payment updates and requests show up here.'**
  String get notificationsEmpty;

  /// No description provided for @markAllRead.
  ///
  /// In en, this message translates to:
  /// **'Mark all read'**
  String get markAllRead;

  /// No description provided for @pushAskTitle.
  ///
  /// In en, this message translates to:
  /// **'Get updates?'**
  String get pushAskTitle;

  /// No description provided for @pushAskBody.
  ///
  /// In en, this message translates to:
  /// **'We will tell you when a payment is approved or someone needs your item. No spam.'**
  String get pushAskBody;

  /// No description provided for @allow.
  ///
  /// In en, this message translates to:
  /// **'Allow'**
  String get allow;

  /// No description provided for @editProfile.
  ///
  /// In en, this message translates to:
  /// **'Edit profile'**
  String get editProfile;

  /// No description provided for @startRenting.
  ///
  /// In en, this message translates to:
  /// **'Start renting out'**
  String get startRenting;

  /// No description provided for @myPlan.
  ///
  /// In en, this message translates to:
  /// **'My plan'**
  String get myPlan;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @helpSafety.
  ///
  /// In en, this message translates to:
  /// **'Help and safety'**
  String get helpSafety;

  /// No description provided for @termsPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Terms and Privacy'**
  String get termsPrivacy;

  /// No description provided for @deleteMyAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete my account'**
  String get deleteMyAccount;

  /// No description provided for @logout.
  ///
  /// In en, this message translates to:
  /// **'Log out'**
  String get logout;

  /// No description provided for @referFriend.
  ///
  /// In en, this message translates to:
  /// **'Refer a friend'**
  String get referFriend;

  /// No description provided for @requests.
  ///
  /// In en, this message translates to:
  /// **'My requests'**
  String get requests;

  /// No description provided for @getVerified.
  ///
  /// In en, this message translates to:
  /// **'Get ID verified'**
  String get getVerified;

  /// No description provided for @myShop.
  ///
  /// In en, this message translates to:
  /// **'My shop page'**
  String get myShop;

  /// No description provided for @guestProfile.
  ///
  /// In en, this message translates to:
  /// **'You are browsing as a guest'**
  String get guestProfile;

  /// No description provided for @deleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete your account'**
  String get deleteTitle;

  /// No description provided for @deleteWhat.
  ///
  /// In en, this message translates to:
  /// **'Deleted: your profile, all your items and photos, saved items, requests, notifications, shop page and ID photo.'**
  String get deleteWhat;

  /// No description provided for @deleteKept.
  ///
  /// In en, this message translates to:
  /// **'Kept: payment records needed for tax, without your name or number.'**
  String get deleteKept;

  /// No description provided for @deleteTiming.
  ///
  /// In en, this message translates to:
  /// **'Your items are hidden right away. Everything else is removed within 7 days.'**
  String get deleteTiming;

  /// No description provided for @deletePlanWarning.
  ///
  /// In en, this message translates to:
  /// **'Your running plan ends and is not refunded.'**
  String get deletePlanWarning;

  /// No description provided for @reasonOptional.
  ///
  /// In en, this message translates to:
  /// **'Reason (optional)'**
  String get reasonOptional;

  /// No description provided for @confirmWithOtp.
  ///
  /// In en, this message translates to:
  /// **'Confirm with OTP'**
  String get confirmWithOtp;

  /// No description provided for @deleteFinal.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get deleteFinal;

  /// No description provided for @deleteStarted.
  ///
  /// In en, this message translates to:
  /// **'Deletion started. You have been logged out.'**
  String get deleteStarted;

  /// No description provided for @howItWorks.
  ///
  /// In en, this message translates to:
  /// **'How renting works'**
  String get howItWorks;

  /// No description provided for @howItWorksBody.
  ///
  /// In en, this message translates to:
  /// **'Find an item, chat with the owner on WhatsApp, and agree dates, rent and deposit between you. Quickett does not take any commission and does not hold money.'**
  String get howItWorksBody;

  /// No description provided for @safetyTips.
  ///
  /// In en, this message translates to:
  /// **'Safety tips'**
  String get safetyTips;

  /// No description provided for @faqs.
  ///
  /// In en, this message translates to:
  /// **'Questions'**
  String get faqs;

  /// No description provided for @contactSupport.
  ///
  /// In en, this message translates to:
  /// **'Contact support'**
  String get contactSupport;

  /// No description provided for @grievanceOfficer.
  ///
  /// In en, this message translates to:
  /// **'Grievance officer'**
  String get grievanceOfficer;

  /// No description provided for @referTitle.
  ///
  /// In en, this message translates to:
  /// **'Refer a friend'**
  String get referTitle;

  /// No description provided for @referBody.
  ///
  /// In en, this message translates to:
  /// **'When a friend you invite buys their first plan, you get {days} free days.'**
  String referBody(Object days);

  /// No description provided for @yourCode.
  ///
  /// In en, this message translates to:
  /// **'Your code'**
  String get yourCode;

  /// No description provided for @shareCode.
  ///
  /// In en, this message translates to:
  /// **'Share invite'**
  String get shareCode;

  /// No description provided for @rewardsEarned.
  ///
  /// In en, this message translates to:
  /// **'{count} rewards · {days} days earned'**
  String rewardsEarned(Object count, Object days);

  /// No description provided for @haveCode.
  ///
  /// In en, this message translates to:
  /// **'Got a code from a friend?'**
  String get haveCode;

  /// No description provided for @codeApplied.
  ///
  /// In en, this message translates to:
  /// **'Code applied'**
  String get codeApplied;

  /// No description provided for @shareCardTitle.
  ///
  /// In en, this message translates to:
  /// **'Share this item'**
  String get shareCardTitle;

  /// No description provided for @whatsappStatus.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp Status'**
  String get whatsappStatus;

  /// No description provided for @copyLink.
  ///
  /// In en, this message translates to:
  /// **'Copy link'**
  String get copyLink;

  /// No description provided for @more.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get more;

  /// No description provided for @linkCopied.
  ///
  /// In en, this message translates to:
  /// **'Link copied'**
  String get linkCopied;

  /// No description provided for @requestTitle.
  ///
  /// In en, this message translates to:
  /// **'Request an item'**
  String get requestTitle;

  /// No description provided for @requestWhat.
  ///
  /// In en, this message translates to:
  /// **'What do you need?'**
  String get requestWhat;

  /// No description provided for @requestWhatHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. DSLR for a wedding on Sunday'**
  String get requestWhatHint;

  /// No description provided for @fromDate.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get fromDate;

  /// No description provided for @toDate.
  ///
  /// In en, this message translates to:
  /// **'To'**
  String get toDate;

  /// No description provided for @post.
  ///
  /// In en, this message translates to:
  /// **'Post'**
  String get post;

  /// No description provided for @requestPosted.
  ///
  /// In en, this message translates to:
  /// **'Posted. {count} owners nearby were told.'**
  String requestPosted(Object count);

  /// No description provided for @requestLimit.
  ///
  /// In en, this message translates to:
  /// **'You can post 5 requests a day.'**
  String get requestLimit;

  /// No description provided for @requestsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No requests yet'**
  String get requestsEmpty;

  /// No description provided for @replyOnWhatsapp.
  ///
  /// In en, this message translates to:
  /// **'Reply on WhatsApp'**
  String get replyOnWhatsapp;

  /// No description provided for @nearMeAskTitle.
  ///
  /// In en, this message translates to:
  /// **'Sort by distance?'**
  String get nearMeAskTitle;

  /// No description provided for @nearMeAskBody.
  ///
  /// In en, this message translates to:
  /// **'We use your approximate location (about 500 m) once to sort items. It is not saved.'**
  String get nearMeAskBody;

  /// No description provided for @useMyLocation.
  ///
  /// In en, this message translates to:
  /// **'Use my location'**
  String get useMyLocation;

  /// No description provided for @locationDenied.
  ///
  /// In en, this message translates to:
  /// **'Location is off, so we sorted by your city.'**
  String get locationDenied;

  /// No description provided for @idTitle.
  ///
  /// In en, this message translates to:
  /// **'Get the verified mark'**
  String get idTitle;

  /// No description provided for @idBody.
  ///
  /// In en, this message translates to:
  /// **'Upload a clear photo of the front of a government ID. Only our senior team sees it, and it is deleted 30 days after the check. We never ask you to type the ID number.'**
  String get idBody;

  /// No description provided for @uploadId.
  ///
  /// In en, this message translates to:
  /// **'Upload ID photo'**
  String get uploadId;

  /// No description provided for @idPending.
  ///
  /// In en, this message translates to:
  /// **'We are checking your ID.'**
  String get idPending;

  /// No description provided for @idVerified.
  ///
  /// In en, this message translates to:
  /// **'You are verified.'**
  String get idVerified;

  /// No description provided for @idRejected.
  ///
  /// In en, this message translates to:
  /// **'Not verified: {reason}'**
  String idRejected(Object reason);

  /// No description provided for @shopTitle.
  ///
  /// In en, this message translates to:
  /// **'Shop page'**
  String get shopTitle;

  /// No description provided for @shopNeedsBusiness.
  ///
  /// In en, this message translates to:
  /// **'Shop pages come with the Business plan.'**
  String get shopNeedsBusiness;

  /// No description provided for @shopName.
  ///
  /// In en, this message translates to:
  /// **'Shop name'**
  String get shopName;

  /// No description provided for @timings.
  ///
  /// In en, this message translates to:
  /// **'Timings'**
  String get timings;

  /// No description provided for @about.
  ///
  /// In en, this message translates to:
  /// **'About'**
  String get about;

  /// No description provided for @logo.
  ///
  /// In en, this message translates to:
  /// **'Logo'**
  String get logo;

  /// No description provided for @shopSaved.
  ///
  /// In en, this message translates to:
  /// **'Shop page saved'**
  String get shopSaved;

  /// No description provided for @english.
  ///
  /// In en, this message translates to:
  /// **'English'**
  String get english;

  /// No description provided for @hindi.
  ///
  /// In en, this message translates to:
  /// **'हिंदी'**
  String get hindi;

  /// No description provided for @somethingWrong.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Please try again.'**
  String get somethingWrong;

  /// No description provided for @galleryTitle.
  ///
  /// In en, this message translates to:
  /// **'Component gallery'**
  String get galleryTitle;

  /// No description provided for @homeHeadline.
  ///
  /// In en, this message translates to:
  /// **'What do you want to rent today?'**
  String get homeHeadline;

  /// No description provided for @requestCta.
  ///
  /// In en, this message translates to:
  /// **'Request'**
  String get requestCta;

  /// No description provided for @activePlan.
  ///
  /// In en, this message translates to:
  /// **'Active plan'**
  String get activePlan;

  /// No description provided for @yourPlan.
  ///
  /// In en, this message translates to:
  /// **'Your plan'**
  String get yourPlan;

  /// No description provided for @manage.
  ///
  /// In en, this message translates to:
  /// **'Manage'**
  String get manage;

  /// No description provided for @listerTag.
  ///
  /// In en, this message translates to:
  /// **'Lister'**
  String get listerTag;

  /// No description provided for @addNewListing.
  ///
  /// In en, this message translates to:
  /// **'Add a new listing'**
  String get addNewListing;

  /// No description provided for @inviteTitle.
  ///
  /// In en, this message translates to:
  /// **'Invite listers, get free days'**
  String get inviteTitle;

  /// No description provided for @inviteBody.
  ///
  /// In en, this message translates to:
  /// **'When a friend buys a plan with your code, you both get extra days.'**
  String get inviteBody;

  /// No description provided for @skip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get skip;

  /// No description provided for @next.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get next;

  /// No description provided for @getStarted.
  ///
  /// In en, this message translates to:
  /// **'Get started'**
  String get getStarted;

  /// No description provided for @intro1Title.
  ///
  /// In en, this message translates to:
  /// **'Rent anything, near you'**
  String get intro1Title;

  /// No description provided for @intro1Body.
  ///
  /// In en, this message translates to:
  /// **'Cameras, drills, sofas, party lights and more, from people in your own city. Use it for a day, a week or a month.'**
  String get intro1Body;

  /// No description provided for @intro2Title.
  ///
  /// In en, this message translates to:
  /// **'Talk to the owner directly'**
  String get intro2Title;

  /// No description provided for @intro2Body.
  ///
  /// In en, this message translates to:
  /// **'Ask, agree and meet the owner yourself. No middleman and no booking fee. Your number is never shown publicly.'**
  String get intro2Body;

  /// No description provided for @intro3Title.
  ///
  /// In en, this message translates to:
  /// **'Earn from things you don\'t use'**
  String get intro3Title;

  /// No description provided for @intro3Body.
  ///
  /// In en, this message translates to:
  /// **'That camera in the cupboard can pay for itself. Put it on rent in two minutes and people nearby will find it.'**
  String get intro3Body;

  /// No description provided for @introAsk.
  ///
  /// In en, this message translates to:
  /// **'Is the camera free on Saturday?'**
  String get introAsk;

  /// No description provided for @introReply.
  ///
  /// In en, this message translates to:
  /// **'Yes! Pick it up at 10 am'**
  String get introReply;

  /// No description provided for @introPrivate.
  ///
  /// In en, this message translates to:
  /// **'Number stays private'**
  String get introPrivate;

  /// No description provided for @cheerDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get cheerDone;

  /// No description provided for @cheerPaidTitle.
  ///
  /// In en, this message translates to:
  /// **'Payment approved!'**
  String get cheerPaidTitle;

  /// No description provided for @cheerPaidBody.
  ///
  /// In en, this message translates to:
  /// **'{plan} is active. Your items are live for people nearby.'**
  String cheerPaidBody(String plan);

  /// No description provided for @cheerBoostBody.
  ///
  /// In en, this message translates to:
  /// **'Your item is now featured at the top.'**
  String get cheerBoostBody;

  /// No description provided for @cheerSentTitle.
  ///
  /// In en, this message translates to:
  /// **'Payment sent for checking'**
  String get cheerSentTitle;

  /// No description provided for @cheerSentBody.
  ///
  /// In en, this message translates to:
  /// **'We match it with the bank statement, usually within a few hours.'**
  String get cheerSentBody;

  /// No description provided for @cheerPlanTitle.
  ///
  /// In en, this message translates to:
  /// **'Plan active!'**
  String get cheerPlanTitle;

  /// No description provided for @cheerWelcome.
  ///
  /// In en, this message translates to:
  /// **'You\'re all set'**
  String get cheerWelcome;

  /// No description provided for @cheerWelcomeBody.
  ///
  /// In en, this message translates to:
  /// **'Have a look at what people near you have put on rent.'**
  String get cheerWelcomeBody;

  /// No description provided for @cheerIdTitle.
  ///
  /// In en, this message translates to:
  /// **'ID sent'**
  String get cheerIdTitle;

  /// No description provided for @cheerIdBody.
  ///
  /// In en, this message translates to:
  /// **'We\'ll add the verified mark once our team checks it.'**
  String get cheerIdBody;

  /// No description provided for @cheerRequestTitle.
  ///
  /// In en, this message translates to:
  /// **'Request posted'**
  String get cheerRequestTitle;

  /// No description provided for @cheerReviewTitle.
  ///
  /// In en, this message translates to:
  /// **'Sent for review'**
  String get cheerReviewTitle;

  /// No description provided for @noPaymentsYet.
  ///
  /// In en, this message translates to:
  /// **'No payments yet. When you buy a plan or a boost, it shows up here with its status.'**
  String get noPaymentsYet;

  /// No description provided for @greetMorning.
  ///
  /// In en, this message translates to:
  /// **'Good morning'**
  String get greetMorning;

  /// No description provided for @greetAfternoon.
  ///
  /// In en, this message translates to:
  /// **'Good afternoon'**
  String get greetAfternoon;

  /// No description provided for @greetEvening.
  ///
  /// In en, this message translates to:
  /// **'Good evening'**
  String get greetEvening;

  /// No description provided for @searchFor.
  ///
  /// In en, this message translates to:
  /// **'Search '**
  String get searchFor;

  /// No description provided for @chatInApp.
  ///
  /// In en, this message translates to:
  /// **'Chat'**
  String get chatInApp;

  /// No description provided for @chatsTitle.
  ///
  /// In en, this message translates to:
  /// **'Chats'**
  String get chatsTitle;

  /// No description provided for @chatsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No chats yet. Open an item and tap Chat to ask the owner anything.'**
  String get chatsEmpty;

  /// No description provided for @chatHint.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get chatHint;

  /// No description provided for @chatTyping.
  ///
  /// In en, this message translates to:
  /// **'typing…'**
  String get chatTyping;

  /// No description provided for @chatToday.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get chatToday;

  /// No description provided for @chatYesterday.
  ///
  /// In en, this message translates to:
  /// **'Yesterday'**
  String get chatYesterday;

  /// No description provided for @chatCantReply.
  ///
  /// In en, this message translates to:
  /// **'You can\'t reply to this chat.'**
  String get chatCantReply;

  /// No description provided for @chatYouBlocked.
  ///
  /// In en, this message translates to:
  /// **'You blocked this person.'**
  String get chatYouBlocked;

  /// No description provided for @chatNumberBlocked.
  ///
  /// In en, this message translates to:
  /// **'Mobile numbers can\'t be sent in chat. Keep the conversation here, it keeps both of you safe.'**
  String get chatNumberBlocked;

  /// No description provided for @chatScamWarn.
  ///
  /// In en, this message translates to:
  /// **'Careful: this asks for money in advance. Never pay before you see the item.'**
  String get chatScamWarn;

  /// No description provided for @chatSafety.
  ///
  /// In en, this message translates to:
  /// **'Talk and agree on everything here. Never pay in advance before you see the item.'**
  String get chatSafety;

  /// No description provided for @chatNotSent.
  ///
  /// In en, this message translates to:
  /// **'Not sent. Tap to try again.'**
  String get chatNotSent;

  /// No description provided for @chatOlder.
  ///
  /// In en, this message translates to:
  /// **'Earlier messages'**
  String get chatOlder;

  /// No description provided for @chatItemGone.
  ///
  /// In en, this message translates to:
  /// **'This item is no longer listed'**
  String get chatItemGone;

  /// No description provided for @chatYou.
  ///
  /// In en, this message translates to:
  /// **'You: '**
  String get chatYou;

  /// No description provided for @chatAsk1.
  ///
  /// In en, this message translates to:
  /// **'Is it available?'**
  String get chatAsk1;

  /// No description provided for @chatAsk2.
  ///
  /// In en, this message translates to:
  /// **'What\'s the final price?'**
  String get chatAsk2;

  /// No description provided for @chatAsk3.
  ///
  /// In en, this message translates to:
  /// **'Where can I pick it up?'**
  String get chatAsk3;

  /// No description provided for @chatOwner1.
  ///
  /// In en, this message translates to:
  /// **'Yes, it\'s available'**
  String get chatOwner1;

  /// No description provided for @chatOwner2.
  ///
  /// In en, this message translates to:
  /// **'Sorry, booked on those dates'**
  String get chatOwner2;

  /// No description provided for @chatOwner3.
  ///
  /// In en, this message translates to:
  /// **'When do you want to pick it up?'**
  String get chatOwner3;

  /// No description provided for @chatAbout.
  ///
  /// In en, this message translates to:
  /// **'About {item}'**
  String chatAbout(String item);

  /// No description provided for @chatOffline.
  ///
  /// In en, this message translates to:
  /// **'Connecting…'**
  String get chatOffline;

  /// No description provided for @chatNoName.
  ///
  /// In en, this message translates to:
  /// **'Quickett user'**
  String get chatNoName;

  /// No description provided for @whatsappShort.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp'**
  String get whatsappShort;

  /// No description provided for @rentSendDates.
  ///
  /// In en, this message translates to:
  /// **'Send rental dates'**
  String get rentSendDates;

  /// No description provided for @rentDatesTitle.
  ///
  /// In en, this message translates to:
  /// **'Rental dates'**
  String get rentDatesTitle;

  /// No description provided for @rentPickDates.
  ///
  /// In en, this message translates to:
  /// **'Pick dates'**
  String get rentPickDates;

  /// No description provided for @rentAmount.
  ///
  /// In en, this message translates to:
  /// **'Total rent (₹)'**
  String get rentAmount;

  /// No description provided for @rentAmountHint.
  ///
  /// In en, this message translates to:
  /// **'Leave empty to use your rates'**
  String get rentAmountHint;

  /// No description provided for @rentDeposit.
  ///
  /// In en, this message translates to:
  /// **'Deposit (₹)'**
  String get rentDeposit;

  /// No description provided for @rentNote.
  ///
  /// In en, this message translates to:
  /// **'Note (optional)'**
  String get rentNote;

  /// No description provided for @rentNoteHint.
  ///
  /// In en, this message translates to:
  /// **'Pickup time, what\'s included…'**
  String get rentNoteHint;

  /// No description provided for @rentSend.
  ///
  /// In en, this message translates to:
  /// **'Send to {name}'**
  String rentSend(String name);

  /// No description provided for @rentStatusPROPOSED.
  ///
  /// In en, this message translates to:
  /// **'Waiting for {name} to confirm'**
  String rentStatusPROPOSED(String name);

  /// No description provided for @rentStatusPROPOSEDSeeker.
  ///
  /// In en, this message translates to:
  /// **'{name} sent these dates'**
  String rentStatusPROPOSEDSeeker(String name);

  /// No description provided for @rentStatusCONFIRMED.
  ///
  /// In en, this message translates to:
  /// **'Confirmed'**
  String get rentStatusCONFIRMED;

  /// No description provided for @rentStatusACTIVE.
  ///
  /// In en, this message translates to:
  /// **'With the renter'**
  String get rentStatusACTIVE;

  /// No description provided for @rentStatusRETURNED.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get rentStatusRETURNED;

  /// No description provided for @rentStatusDECLINED.
  ///
  /// In en, this message translates to:
  /// **'Not accepted'**
  String get rentStatusDECLINED;

  /// No description provided for @rentStatusCANCELLED.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get rentStatusCANCELLED;

  /// No description provided for @rentStatusEXPIRED.
  ///
  /// In en, this message translates to:
  /// **'Expired'**
  String get rentStatusEXPIRED;

  /// No description provided for @rentDays.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =1{1 day} other{{n} days}}'**
  String rentDays(int n);

  /// No description provided for @rentRentLine.
  ///
  /// In en, this message translates to:
  /// **'Rent {rent} · Deposit {deposit}'**
  String rentRentLine(String rent, String deposit);

  /// No description provided for @rentConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get rentConfirm;

  /// No description provided for @rentDecline.
  ///
  /// In en, this message translates to:
  /// **'Not now'**
  String get rentDecline;

  /// No description provided for @rentCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel rental'**
  String get rentCancel;

  /// No description provided for @rentHandover.
  ///
  /// In en, this message translates to:
  /// **'Hand over'**
  String get rentHandover;

  /// No description provided for @rentMarkReturned.
  ///
  /// In en, this message translates to:
  /// **'Mark returned'**
  String get rentMarkReturned;

  /// No description provided for @rentRate.
  ///
  /// In en, this message translates to:
  /// **'Rate {name}'**
  String rentRate(String name);

  /// No description provided for @rentHandoverTitle.
  ///
  /// In en, this message translates to:
  /// **'Hand over the item'**
  String get rentHandoverTitle;

  /// No description provided for @rentReturnTitle.
  ///
  /// In en, this message translates to:
  /// **'Item returned'**
  String get rentReturnTitle;

  /// No description provided for @rentPhotos.
  ///
  /// In en, this message translates to:
  /// **'Photos of the item (up to 4)'**
  String get rentPhotos;

  /// No description provided for @rentPhotosHelp.
  ///
  /// In en, this message translates to:
  /// **'Only you and {name} can see these. They help if there is a disagreement later.'**
  String rentPhotosHelp(String name);

  /// No description provided for @rentAddPhoto.
  ///
  /// In en, this message translates to:
  /// **'Add photo'**
  String get rentAddPhoto;

  /// No description provided for @rentConditionHint.
  ///
  /// In en, this message translates to:
  /// **'Condition, what\'s included…'**
  String get rentConditionHint;

  /// No description provided for @rentDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get rentDone;

  /// No description provided for @rentRateTitle.
  ///
  /// In en, this message translates to:
  /// **'How was it with {name}?'**
  String rentRateTitle(String name);

  /// No description provided for @rentRateHint.
  ///
  /// In en, this message translates to:
  /// **'A few words for the next person (optional)'**
  String get rentRateHint;

  /// No description provided for @rentRateSend.
  ///
  /// In en, this message translates to:
  /// **'Send rating'**
  String get rentRateSend;

  /// No description provided for @rentYourRating.
  ///
  /// In en, this message translates to:
  /// **'Your rating'**
  String get rentYourRating;

  /// No description provided for @rentTheirRating.
  ///
  /// In en, this message translates to:
  /// **'{name} rated you'**
  String rentTheirRating(String name);

  /// No description provided for @rentHandedNote.
  ///
  /// In en, this message translates to:
  /// **'Handed over'**
  String get rentHandedNote;

  /// No description provided for @rentReturnedNote.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get rentReturnedNote;

  /// No description provided for @rentConfirmedToast.
  ///
  /// In en, this message translates to:
  /// **'Rental confirmed'**
  String get rentConfirmedToast;

  /// No description provided for @myRentals.
  ///
  /// In en, this message translates to:
  /// **'My rentals'**
  String get myRentals;

  /// No description provided for @myRentalsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No rentals yet. When you agree dates in a chat, they show up here.'**
  String get myRentalsEmpty;

  /// No description provided for @reviewsTitle.
  ///
  /// In en, this message translates to:
  /// **'Ratings for {name}'**
  String reviewsTitle(String name);

  /// No description provided for @reviewsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No ratings yet.'**
  String get reviewsEmpty;

  /// No description provided for @reviewsCount.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =1{1 rating} other{{n} ratings}}'**
  String reviewsCount(int n);

  /// No description provided for @reviewAsRenter.
  ///
  /// In en, this message translates to:
  /// **'rented {item}'**
  String reviewAsRenter(String item);

  /// No description provided for @reviewAsOwner.
  ///
  /// In en, this message translates to:
  /// **'rented out {item}'**
  String reviewAsOwner(String item);

  /// No description provided for @noRatingsYet.
  ///
  /// In en, this message translates to:
  /// **'New on Quickett'**
  String get noRatingsYet;

  /// No description provided for @bookedTitle.
  ///
  /// In en, this message translates to:
  /// **'Booked dates'**
  String get bookedTitle;

  /// No description provided for @bookedNone.
  ///
  /// In en, this message translates to:
  /// **'Free for the next few months'**
  String get bookedNone;

  /// No description provided for @bookedFrom.
  ///
  /// In en, this message translates to:
  /// **'{start} – {end}'**
  String bookedFrom(String start, String end);

  /// No description provided for @itemRentFor.
  ///
  /// In en, this message translates to:
  /// **'Rent for'**
  String get itemRentFor;

  /// No description provided for @itemPeriod.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =1{1 Day} other{{n} Days}}'**
  String itemPeriod(int n);

  /// No description provided for @itemPickStart.
  ///
  /// In en, this message translates to:
  /// **'Pick a start date'**
  String get itemPickStart;

  /// No description provided for @itemChangeDates.
  ///
  /// In en, this message translates to:
  /// **'Tap to change dates'**
  String get itemChangeDates;

  /// No description provided for @itemRefundable.
  ///
  /// In en, this message translates to:
  /// **'Refundable deposit'**
  String get itemRefundable;

  /// No description provided for @itemBook.
  ///
  /// In en, this message translates to:
  /// **'Book {amount}'**
  String itemBook(String amount);

  /// No description provided for @itemBookPlain.
  ///
  /// In en, this message translates to:
  /// **'Book'**
  String get itemBookPlain;

  /// No description provided for @itemRentals.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =0{no rentals yet} =1{1 rental} other{{count} rentals}}'**
  String itemRentals(int count);

  /// No description provided for @itemOnlyYou.
  ///
  /// In en, this message translates to:
  /// **'Only you can see these numbers'**
  String get itemOnlyYou;

  /// No description provided for @itemViews.
  ///
  /// In en, this message translates to:
  /// **'Views'**
  String get itemViews;

  /// No description provided for @itemChats.
  ///
  /// In en, this message translates to:
  /// **'Chats'**
  String get itemChats;

  /// No description provided for @itemWaTaps.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp taps'**
  String get itemWaTaps;

  /// No description provided for @itemVerifiedLister.
  ///
  /// In en, this message translates to:
  /// **'Verified lister'**
  String get itemVerifiedLister;

  /// No description provided for @itemLister.
  ///
  /// In en, this message translates to:
  /// **'Lister'**
  String get itemLister;

  /// No description provided for @chatAboutSeeker.
  ///
  /// In en, this message translates to:
  /// **'You are chatting about this item'**
  String get chatAboutSeeker;

  /// No description provided for @chatAboutOwner.
  ///
  /// In en, this message translates to:
  /// **'{name} is asking about your item'**
  String chatAboutOwner(String name);

  /// No description provided for @chatAskedDates.
  ///
  /// In en, this message translates to:
  /// **'Asked for {dates}'**
  String chatAskedDates(String dates);

  /// No description provided for @itemWeek.
  ///
  /// In en, this message translates to:
  /// **'1 Week'**
  String get itemWeek;

  /// No description provided for @policyTitle.
  ///
  /// In en, this message translates to:
  /// **'We updated our privacy policy'**
  String get policyTitle;

  /// No description provided for @policyBody.
  ///
  /// In en, this message translates to:
  /// **'Please read what changed and accept to keep using Quickett.'**
  String get policyBody;

  /// No description provided for @policyPoint1.
  ///
  /// In en, this message translates to:
  /// **'We keep a record of what you do in the app (sign in, searches, items you open or save) for 180 days, to stop fraud and help you.'**
  String get policyPoint1;

  /// No description provided for @policyPoint2.
  ///
  /// In en, this message translates to:
  /// **'Your chats stay private. Our team can read a chat only if one of you reports the other, and every read is logged.'**
  String get policyPoint2;

  /// No description provided for @policyRead.
  ///
  /// In en, this message translates to:
  /// **'Read the full policy'**
  String get policyRead;

  /// No description provided for @policyAccept.
  ///
  /// In en, this message translates to:
  /// **'I agree, continue'**
  String get policyAccept;

  /// No description provided for @policySignOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out instead'**
  String get policySignOut;

  /// No description provided for @issueReport.
  ///
  /// In en, this message translates to:
  /// **'Report a problem'**
  String get issueReport;

  /// No description provided for @checkYouOk.
  ///
  /// In en, this message translates to:
  /// **'You checked it at pickup: all good'**
  String get checkYouOk;

  /// No description provided for @checkYouProblem.
  ///
  /// In en, this message translates to:
  /// **'You found a problem at pickup'**
  String get checkYouProblem;

  /// No description provided for @checkTheyOk.
  ///
  /// In en, this message translates to:
  /// **'{name} checked it at pickup: all good'**
  String checkTheyOk(String name);

  /// No description provided for @checkTheyProblem.
  ///
  /// In en, this message translates to:
  /// **'{name} found a problem at pickup'**
  String checkTheyProblem(String name);

  /// No description provided for @condOk.
  ///
  /// In en, this message translates to:
  /// **'Same as before'**
  String get condOk;

  /// No description provided for @condDamage.
  ///
  /// In en, this message translates to:
  /// **'Damaged'**
  String get condDamage;

  /// No description provided for @condMissing.
  ///
  /// In en, this message translates to:
  /// **'Something missing'**
  String get condMissing;

  /// No description provided for @depositBack.
  ///
  /// In en, this message translates to:
  /// **'{amount} deposit given back'**
  String depositBack(String amount);

  /// No description provided for @depositKept.
  ///
  /// In en, this message translates to:
  /// **'{amount} deposit not given back yet'**
  String depositKept(String amount);

  /// No description provided for @photosRemoved.
  ///
  /// In en, this message translates to:
  /// **'Photos were removed 90 days after this rental ended.'**
  String get photosRemoved;

  /// No description provided for @checkThanks.
  ///
  /// In en, this message translates to:
  /// **'Thanks. Enjoy using it!'**
  String get checkThanks;

  /// No description provided for @checkTitle.
  ///
  /// In en, this message translates to:
  /// **'Got it? Check it now'**
  String get checkTitle;

  /// No description provided for @checkBody.
  ///
  /// In en, this message translates to:
  /// **'Compare it with {name}\'s handover photos. If something is off, tell us within 48 hours.'**
  String checkBody(String name);

  /// No description provided for @checkOk.
  ///
  /// In en, this message translates to:
  /// **'All good'**
  String get checkOk;

  /// No description provided for @checkProblem.
  ///
  /// In en, this message translates to:
  /// **'Something\'s wrong'**
  String get checkProblem;

  /// No description provided for @issueDAMAGE.
  ///
  /// In en, this message translates to:
  /// **'It came back damaged'**
  String get issueDAMAGE;

  /// No description provided for @issueNOT_RETURNED.
  ///
  /// In en, this message translates to:
  /// **'Not returned yet'**
  String get issueNOT_RETURNED;

  /// No description provided for @issueNOT_AS_SHOWN.
  ///
  /// In en, this message translates to:
  /// **'Not as shown in the photos'**
  String get issueNOT_AS_SHOWN;

  /// No description provided for @issueDEPOSIT_NOT_RETURNED.
  ///
  /// In en, this message translates to:
  /// **'Deposit not given back'**
  String get issueDEPOSIT_NOT_RETURNED;

  /// No description provided for @issueYou.
  ///
  /// In en, this message translates to:
  /// **'You reported: {kind}'**
  String issueYou(String kind);

  /// No description provided for @issueThem.
  ///
  /// In en, this message translates to:
  /// **'{name} reported: {kind}'**
  String issueThem(String name, String kind);

  /// No description provided for @issueOpen.
  ///
  /// In en, this message translates to:
  /// **'Our team is looking into it and may call you both.'**
  String get issueOpen;

  /// No description provided for @issueSorted.
  ///
  /// In en, this message translates to:
  /// **'Sorted: {note}'**
  String issueSorted(String note);

  /// No description provided for @rentPhotosMin.
  ///
  /// In en, this message translates to:
  /// **'Add at least {n} photos'**
  String rentPhotosMin(int n);

  /// No description provided for @returnPhotoNeeded.
  ///
  /// In en, this message translates to:
  /// **'Add a photo that shows the problem'**
  String get returnPhotoNeeded;

  /// No description provided for @returnNoteNeeded.
  ///
  /// In en, this message translates to:
  /// **'Say in a few words what\'s wrong'**
  String get returnNoteNeeded;

  /// No description provided for @depositAnswerNeeded.
  ///
  /// In en, this message translates to:
  /// **'Say whether you gave the deposit back'**
  String get depositAnswerNeeded;

  /// No description provided for @handoverHelp.
  ///
  /// In en, this message translates to:
  /// **'Take photos from the front and of any old marks or scratches. Only you, {name} and our team (if there\'s a problem) can see them.'**
  String handoverHelp(String name);

  /// No description provided for @returnHelp.
  ///
  /// In en, this message translates to:
  /// **'Check the item before {name} leaves. Photos help if there\'s a disagreement later.'**
  String returnHelp(String name);

  /// No description provided for @returnHow.
  ///
  /// In en, this message translates to:
  /// **'How did it come back?'**
  String get returnHow;

  /// No description provided for @returnProblemHelp.
  ///
  /// In en, this message translates to:
  /// **'We\'ll open a problem and tell {name}. As per our Terms, the renter pays for damage or loss.'**
  String returnProblemHelp(String name);

  /// No description provided for @photoCount.
  ///
  /// In en, this message translates to:
  /// **'{n} of 4'**
  String photoCount(int n);

  /// No description provided for @photoCountMin.
  ///
  /// In en, this message translates to:
  /// **'{n} of 4 · at least {min}'**
  String photoCountMin(int n, int min);

  /// No description provided for @returnWhatWrong.
  ///
  /// In en, this message translates to:
  /// **'What\'s wrong?'**
  String get returnWhatWrong;

  /// No description provided for @returnWhatWrongHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. lens cap missing, scratch on the side'**
  String get returnWhatWrongHint;

  /// No description provided for @depositQ.
  ///
  /// In en, this message translates to:
  /// **'Did you give back the {amount} deposit?'**
  String depositQ(String amount);

  /// No description provided for @depositYes.
  ///
  /// In en, this message translates to:
  /// **'Yes, given back'**
  String get depositYes;

  /// No description provided for @depositNo.
  ///
  /// In en, this message translates to:
  /// **'Not yet'**
  String get depositNo;

  /// No description provided for @depositNoHelp.
  ///
  /// In en, this message translates to:
  /// **'Keep it only to cover damage or loss, and settle it through our team.'**
  String get depositNoHelp;

  /// No description provided for @checkSheetTitle.
  ///
  /// In en, this message translates to:
  /// **'What\'s wrong?'**
  String get checkSheetTitle;

  /// No description provided for @checkSheetHelp.
  ///
  /// In en, this message translates to:
  /// **'Add a photo and a few words. {name} and our team will see it.'**
  String checkSheetHelp(String name);

  /// No description provided for @issueHelp.
  ///
  /// In en, this message translates to:
  /// **'Our team sees the photos from both sides and calls if needed.'**
  String get issueHelp;

  /// No description provided for @issueNoteMin.
  ///
  /// In en, this message translates to:
  /// **'Write at least 10 characters'**
  String get issueNoteMin;

  /// No description provided for @checkHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. screen has a crack that wasn\'t in the photos'**
  String get checkHint;

  /// No description provided for @issueHint.
  ///
  /// In en, this message translates to:
  /// **'What happened, and when?'**
  String get issueHint;

  /// No description provided for @issueTermsNote.
  ///
  /// In en, this message translates to:
  /// **'Loss or damage is paid by the renter as agreed through Quickett (Terms, section 5).'**
  String get issueTermsNote;

  /// No description provided for @issueSent.
  ///
  /// In en, this message translates to:
  /// **'Sent. Our team will look into it.'**
  String get issueSent;

  /// No description provided for @issueSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get issueSend;

  /// No description provided for @dueToday.
  ///
  /// In en, this message translates to:
  /// **'Due back today'**
  String get dueToday;

  /// No description provided for @dueLate.
  ///
  /// In en, this message translates to:
  /// **'{days, plural, =1{1 day late} other{{days} days late}}'**
  String dueLate(int days);

  /// No description provided for @dueOwner.
  ///
  /// In en, this message translates to:
  /// **'{name} returns your {item}'**
  String dueOwner(String name, String item);

  /// No description provided for @dueSeeker.
  ///
  /// In en, this message translates to:
  /// **'Return {item} to {name}'**
  String dueSeeker(String item, String name);

  /// No description provided for @recentTitle.
  ///
  /// In en, this message translates to:
  /// **'You looked at'**
  String get recentTitle;

  /// No description provided for @similarTitle.
  ///
  /// In en, this message translates to:
  /// **'Similar items nearby'**
  String get similarTitle;

  /// No description provided for @reply10m.
  ///
  /// In en, this message translates to:
  /// **'Usually replies in 10 minutes'**
  String get reply10m;

  /// No description provided for @reply1h.
  ///
  /// In en, this message translates to:
  /// **'Usually replies within an hour'**
  String get reply1h;

  /// No description provided for @replyFewHours.
  ///
  /// In en, this message translates to:
  /// **'Usually replies in a few hours'**
  String get replyFewHours;

  /// No description provided for @replyDay.
  ///
  /// In en, this message translates to:
  /// **'Usually replies within a day'**
  String get replyDay;

  /// No description provided for @alertUpTo.
  ///
  /// In en, this message translates to:
  /// **'up to {amount}'**
  String alertUpTo(String amount);

  /// No description provided for @alertVerified.
  ///
  /// In en, this message translates to:
  /// **'verified listers'**
  String get alertVerified;

  /// No description provided for @alertNeedFilter.
  ///
  /// In en, this message translates to:
  /// **'Type what you want or pick a category first'**
  String get alertNeedFilter;

  /// No description provided for @alertSaved.
  ///
  /// In en, this message translates to:
  /// **'Done. We\'ll tell you when one is listed.'**
  String get alertSaved;

  /// No description provided for @alertTitle.
  ///
  /// In en, this message translates to:
  /// **'Tell me when one is listed'**
  String get alertTitle;

  /// No description provided for @alertBody.
  ///
  /// In en, this message translates to:
  /// **'We\'ll send a notification when a new item like this is listed in {city}. Lasts 90 days, at most 5 a day.'**
  String alertBody(String city);

  /// No description provided for @alertVerifiedOnly.
  ///
  /// In en, this message translates to:
  /// **'Only from ID-verified listers'**
  String get alertVerifiedOnly;

  /// No description provided for @alertSave.
  ///
  /// In en, this message translates to:
  /// **'Turn on alert'**
  String get alertSave;

  /// No description provided for @alertStrip.
  ///
  /// In en, this message translates to:
  /// **'Want more choice? Get an alert'**
  String get alertStrip;

  /// No description provided for @alertStripEmpty.
  ///
  /// In en, this message translates to:
  /// **'Tell me when one is listed'**
  String get alertStripEmpty;

  /// No description provided for @alertStripSub.
  ///
  /// In en, this message translates to:
  /// **'We\'ll notify you about new items'**
  String get alertStripSub;

  /// No description provided for @alertsTitle.
  ///
  /// In en, this message translates to:
  /// **'My alerts'**
  String get alertsTitle;

  /// No description provided for @alertsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No alerts yet. Search for something and tap \"Tell me when one is listed\".'**
  String get alertsEmpty;

  /// No description provided for @alertsSearch.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get alertsSearch;

  /// No description provided for @alertsHelp.
  ///
  /// In en, this message translates to:
  /// **'You get a notification when a new item matches. Alerts end on their own after 90 days.'**
  String get alertsHelp;

  /// No description provided for @alertNoMatches.
  ///
  /// In en, this message translates to:
  /// **'nothing new yet'**
  String get alertNoMatches;

  /// No description provided for @alertMatches.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =1{1 match} other{{n} matches}}'**
  String alertMatches(int n);

  /// No description provided for @alertUntil.
  ///
  /// In en, this message translates to:
  /// **'until {date}'**
  String alertUntil(String date);

  /// No description provided for @alertDeleted.
  ///
  /// In en, this message translates to:
  /// **'Alert deleted'**
  String get alertDeleted;

  /// No description provided for @depositRequired.
  ///
  /// In en, this message translates to:
  /// **'Security deposit (₹)'**
  String get depositRequired;

  /// No description provided for @depositMin.
  ///
  /// In en, this message translates to:
  /// **'At least ₹100'**
  String get depositMin;

  /// No description provided for @depositExplain.
  ///
  /// In en, this message translates to:
  /// **'Take it at handover and give it back when the item returns fine. It covers you if something breaks.'**
  String get depositExplain;

  /// No description provided for @depositSuggest.
  ///
  /// In en, this message translates to:
  /// **'Most people ask about {amount} for this rent. Use it'**
  String depositSuggest(String amount);

  /// No description provided for @agrTitle.
  ///
  /// In en, this message translates to:
  /// **'Rental agreement'**
  String get agrTitle;

  /// No description provided for @agrIntro.
  ///
  /// In en, this message translates to:
  /// **'Read this before you confirm. You and {name} both get it as a PDF.'**
  String agrIntro(String name);

  /// No description provided for @agrItem.
  ///
  /// In en, this message translates to:
  /// **'Item'**
  String get agrItem;

  /// No description provided for @agrDates.
  ///
  /// In en, this message translates to:
  /// **'Dates'**
  String get agrDates;

  /// No description provided for @agrRent.
  ///
  /// In en, this message translates to:
  /// **'Rent'**
  String get agrRent;

  /// No description provided for @agrLister.
  ///
  /// In en, this message translates to:
  /// **'Lister'**
  String get agrLister;

  /// No description provided for @agrRenter.
  ///
  /// In en, this message translates to:
  /// **'Renter'**
  String get agrRenter;

  /// No description provided for @agrRef.
  ///
  /// In en, this message translates to:
  /// **'Booking'**
  String get agrRef;

  /// No description provided for @agrTerms.
  ///
  /// In en, this message translates to:
  /// **'What you both agree to'**
  String get agrTerms;

  /// No description provided for @agrVersion.
  ///
  /// In en, this message translates to:
  /// **'Agreement version {version}'**
  String agrVersion(String version);

  /// No description provided for @agrCheck.
  ///
  /// In en, this message translates to:
  /// **'I have read this rental agreement and I agree to it'**
  String get agrCheck;

  /// No description provided for @agrConfirm.
  ///
  /// In en, this message translates to:
  /// **'Agree and confirm'**
  String get agrConfirm;

  /// No description provided for @agrNeedTick.
  ///
  /// In en, this message translates to:
  /// **'Tick the box to agree first'**
  String get agrNeedTick;

  /// No description provided for @agrDoneBody.
  ///
  /// In en, this message translates to:
  /// **'{dates}. The agreement PDF is ready in the chat.'**
  String agrDoneBody(String dates);

  /// No description provided for @payTitleBlock.
  ///
  /// In en, this message translates to:
  /// **'PAYMENT'**
  String get payTitleBlock;

  /// No description provided for @payRent.
  ///
  /// In en, this message translates to:
  /// **'Rent'**
  String get payRent;

  /// No description provided for @payDeposit.
  ///
  /// In en, this message translates to:
  /// **'Deposit (refundable)'**
  String get payDeposit;

  /// No description provided for @methodUpi.
  ///
  /// In en, this message translates to:
  /// **'UPI'**
  String get methodUpi;

  /// No description provided for @methodCash.
  ///
  /// In en, this message translates to:
  /// **'cash'**
  String get methodCash;

  /// No description provided for @payStDue.
  ///
  /// In en, this message translates to:
  /// **'Not paid yet'**
  String get payStDue;

  /// No description provided for @payStReceived.
  ///
  /// In en, this message translates to:
  /// **'You got it · {method}'**
  String payStReceived(String method);

  /// No description provided for @payStGotIt.
  ///
  /// In en, this message translates to:
  /// **'{name} got it · {method}'**
  String payStGotIt(String name, String method);

  /// No description provided for @payStClaimed.
  ///
  /// In en, this message translates to:
  /// **'{name} says they paid by UPI. Check your UPI app.'**
  String payStClaimed(String name);

  /// No description provided for @payStClaimedRef.
  ///
  /// In en, this message translates to:
  /// **'{name} says they paid by UPI, ref ending {last4}. Check your UPI app.'**
  String payStClaimedRef(String name, String last4);

  /// No description provided for @payStWaiting.
  ///
  /// In en, this message translates to:
  /// **'Paid. Waiting for {name} to confirm'**
  String payStWaiting(String name);

  /// No description provided for @payStNotYou.
  ///
  /// In en, this message translates to:
  /// **'You said it hasn\'t reached you'**
  String get payStNotYou;

  /// No description provided for @payStNotThem.
  ///
  /// In en, this message translates to:
  /// **'{name} hasn\'t got this yet. Check your UPI app or ask in the chat.'**
  String payStNotThem(String name);

  /// No description provided for @payGotIt.
  ///
  /// In en, this message translates to:
  /// **'Got it'**
  String get payGotIt;

  /// No description provided for @payNotGot.
  ///
  /// In en, this message translates to:
  /// **'Not received'**
  String get payNotGot;

  /// No description provided for @payMarkReceived.
  ///
  /// In en, this message translates to:
  /// **'Mark as received'**
  String get payMarkReceived;

  /// No description provided for @payHowPaid.
  ///
  /// In en, this message translates to:
  /// **'How did {name} pay {amount}?'**
  String payHowPaid(String name, String amount);

  /// No description provided for @payMarkHint.
  ///
  /// In en, this message translates to:
  /// **'Only mark it once the money is with you. The renter gets a receipt for the rent.'**
  String get payMarkHint;

  /// No description provided for @payGotCash.
  ///
  /// In en, this message translates to:
  /// **'In cash'**
  String get payGotCash;

  /// No description provided for @payGotUpi.
  ///
  /// In en, this message translates to:
  /// **'By UPI'**
  String get payGotUpi;

  /// No description provided for @payMarked.
  ///
  /// In en, this message translates to:
  /// **'Marked as received'**
  String get payMarked;

  /// No description provided for @payReceiptMade.
  ///
  /// In en, this message translates to:
  /// **'Marked as received. The receipt is ready.'**
  String get payReceiptMade;

  /// No description provided for @payNow.
  ///
  /// In en, this message translates to:
  /// **'Pay {name}'**
  String payNow(String name);

  /// No description provided for @payFromDay.
  ///
  /// In en, this message translates to:
  /// **'You can pay from {date}, the day before pickup.'**
  String payFromDay(String date);

  /// No description provided for @paySheetTitle.
  ///
  /// In en, this message translates to:
  /// **'Pay {name}'**
  String paySheetTitle(String name);

  /// No description provided for @payDirect.
  ///
  /// In en, this message translates to:
  /// **'The money goes straight to {name}. Quickett doesn\'t hold it or take a cut.'**
  String payDirect(String name);

  /// No description provided for @payNoUpi.
  ///
  /// In en, this message translates to:
  /// **'{name} hasn\'t added a UPI ID yet. Pay in cash at pickup, or ask for it in the chat.'**
  String payNoUpi(String name);

  /// No description provided for @payCopyUpi.
  ///
  /// In en, this message translates to:
  /// **'Copy UPI ID'**
  String get payCopyUpi;

  /// No description provided for @payUpiCopied.
  ///
  /// In en, this message translates to:
  /// **'UPI ID copied'**
  String get payUpiCopied;

  /// No description provided for @payByUpi.
  ///
  /// In en, this message translates to:
  /// **'Pay {amount} by UPI'**
  String payByUpi(String amount);

  /// No description provided for @payAfter.
  ///
  /// In en, this message translates to:
  /// **'Done in your UPI app? Tell us here so the lister can check it.'**
  String get payAfter;

  /// No description provided for @payUtrOptional.
  ///
  /// In en, this message translates to:
  /// **'UPI reference (optional)'**
  String get payUtrOptional;

  /// No description provided for @payUtrHelp.
  ///
  /// In en, this message translates to:
  /// **'12 digits, in the payment details of your UPI app'**
  String get payUtrHelp;

  /// No description provided for @payIPaid.
  ///
  /// In en, this message translates to:
  /// **'I\'ve paid {amount}'**
  String payIPaid(String amount);

  /// No description provided for @payOpenAgain.
  ///
  /// In en, this message translates to:
  /// **'Open UPI app again'**
  String get payOpenAgain;

  /// No description provided for @payShowQr.
  ///
  /// In en, this message translates to:
  /// **'Show QR'**
  String get payShowQr;

  /// No description provided for @payHideQr.
  ///
  /// In en, this message translates to:
  /// **'Hide QR'**
  String get payHideQr;

  /// No description provided for @payClaimSentTitle.
  ///
  /// In en, this message translates to:
  /// **'Sent'**
  String get payClaimSentTitle;

  /// No description provided for @payClaimSent.
  ///
  /// In en, this message translates to:
  /// **'{name} will confirm once they see it in their account.'**
  String payClaimSent(String name);

  /// No description provided for @payCashInfo.
  ///
  /// In en, this message translates to:
  /// **'Paying cash? Hand it to {name} at pickup. They mark it received here and you get the receipt.'**
  String payCashInfo(String name);

  /// No description provided for @docAgreement.
  ///
  /// In en, this message translates to:
  /// **'Agreement'**
  String get docAgreement;

  /// No description provided for @docReceipt.
  ///
  /// In en, this message translates to:
  /// **'Rent receipt'**
  String get docReceipt;

  /// No description provided for @docPdf.
  ///
  /// In en, this message translates to:
  /// **'PDF · tap to share'**
  String get docPdf;

  /// No description provided for @docNotYet.
  ///
  /// In en, this message translates to:
  /// **'Not ready yet'**
  String get docNotYet;

  /// No description provided for @docAgreementAbout.
  ///
  /// In en, this message translates to:
  /// **'Booking {ref}, agreed to in the app by the renter.'**
  String docAgreementAbout(String ref);

  /// No description provided for @docReceiptAbout.
  ///
  /// In en, this message translates to:
  /// **'Receipt {no}. The money went to the lister directly.'**
  String docReceiptAbout(String no);

  /// No description provided for @docShare.
  ///
  /// In en, this message translates to:
  /// **'Share on WhatsApp'**
  String get docShare;

  /// No description provided for @docOpen.
  ///
  /// In en, this message translates to:
  /// **'Open PDF'**
  String get docOpen;

  /// No description provided for @docCantOpen.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t open the PDF. Try sharing it instead.'**
  String get docCantOpen;

  /// No description provided for @docAgreementWait.
  ///
  /// In en, this message translates to:
  /// **'The agreement is made when the renter confirms.'**
  String get docAgreementWait;

  /// No description provided for @docReceiptWait.
  ///
  /// In en, this message translates to:
  /// **'You get the receipt once {name} marks the rent received.'**
  String docReceiptWait(String name);

  /// No description provided for @docReceiptWaitOwner.
  ///
  /// In en, this message translates to:
  /// **'Mark the rent as received to make the receipt.'**
  String get docReceiptWaitOwner;

  /// No description provided for @docShareTextAgreement.
  ///
  /// In en, this message translates to:
  /// **'Our Quickett rental agreement'**
  String get docShareTextAgreement;

  /// No description provided for @docShareTextReceipt.
  ///
  /// In en, this message translates to:
  /// **'Quickett rent receipt'**
  String get docShareTextReceipt;

  /// No description provided for @payoutRow.
  ///
  /// In en, this message translates to:
  /// **'UPI for rent'**
  String get payoutRow;

  /// No description provided for @payoutTitle.
  ///
  /// In en, this message translates to:
  /// **'Get paid by UPI'**
  String get payoutTitle;

  /// No description provided for @payoutBody.
  ///
  /// In en, this message translates to:
  /// **'Add your UPI ID and renters can pay you from their UPI app on pickup day. The money comes straight to you.'**
  String get payoutBody;

  /// No description provided for @payoutOn.
  ///
  /// In en, this message translates to:
  /// **'Renters can pay you by UPI'**
  String get payoutOn;

  /// No description provided for @payoutNoNumber.
  ///
  /// In en, this message translates to:
  /// **'Use one without your mobile number. Renters see this ID.'**
  String get payoutNoNumber;

  /// No description provided for @payoutName.
  ///
  /// In en, this message translates to:
  /// **'Name on your UPI'**
  String get payoutName;

  /// No description provided for @payoutNameHelp.
  ///
  /// In en, this message translates to:
  /// **'As your UPI app shows it, so renters know it\'s you'**
  String get payoutNameHelp;

  /// No description provided for @payoutSave.
  ///
  /// In en, this message translates to:
  /// **'Save UPI ID'**
  String get payoutSave;

  /// No description provided for @payoutSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved. Renters can now pay you in the app.'**
  String get payoutSaved;

  /// No description provided for @payoutRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove UPI ID'**
  String get payoutRemove;

  /// No description provided for @payoutRemoved.
  ///
  /// In en, this message translates to:
  /// **'Removed. Renters will pay you in cash.'**
  String get payoutRemoved;

  /// No description provided for @payoutBadUpi.
  ///
  /// In en, this message translates to:
  /// **'Type a UPI ID like name@okaxis'**
  String get payoutBadUpi;

  /// No description provided for @payoutNameNeeded.
  ///
  /// In en, this message translates to:
  /// **'Type the name your UPI app shows'**
  String get payoutNameNeeded;

  /// No description provided for @payoutCash.
  ///
  /// In en, this message translates to:
  /// **'No UPI? That\'s fine. Take cash at pickup and mark it received in the chat.'**
  String get payoutCash;

  /// No description provided for @payoutSafe.
  ///
  /// In en, this message translates to:
  /// **'Never share your UPI PIN. You don\'t need a PIN to receive money.'**
  String get payoutSafe;

  /// No description provided for @earnTitle.
  ///
  /// In en, this message translates to:
  /// **'Earnings'**
  String get earnTitle;

  /// No description provided for @earnPrev.
  ///
  /// In en, this message translates to:
  /// **'Previous month'**
  String get earnPrev;

  /// No description provided for @earnNext.
  ///
  /// In en, this message translates to:
  /// **'Next month'**
  String get earnNext;

  /// No description provided for @earnNone.
  ///
  /// In en, this message translates to:
  /// **'No rent marked received this month'**
  String get earnNone;

  /// No description provided for @earnFrom.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =1{from 1 rental} other{from {n} rentals}}'**
  String earnFrom(int n);

  /// No description provided for @earnUpi.
  ///
  /// In en, this message translates to:
  /// **'By UPI'**
  String get earnUpi;

  /// No description provided for @earnCash.
  ///
  /// In en, this message translates to:
  /// **'In cash'**
  String get earnCash;

  /// No description provided for @earnNote.
  ///
  /// In en, this message translates to:
  /// **'Counts rent you marked as received. Deposits are given back, so they\'re not counted.'**
  String get earnNote;

  /// No description provided for @earn6.
  ///
  /// In en, this message translates to:
  /// **'Last 6 months'**
  String get earn6;

  /// No description provided for @earnUnpaid.
  ///
  /// In en, this message translates to:
  /// **'Rent not marked yet'**
  String get earnUnpaid;

  /// No description provided for @earnUnpaidHint.
  ///
  /// In en, this message translates to:
  /// **'Got the money? Mark it in the chat so the renter gets the receipt.'**
  String get earnUnpaidHint;

  /// No description provided for @earnTop.
  ///
  /// In en, this message translates to:
  /// **'Rented most'**
  String get earnTop;

  /// No description provided for @earnTopNone.
  ///
  /// In en, this message translates to:
  /// **'No bookings in the last 90 days yet.'**
  String get earnTopNone;

  /// No description provided for @earnBookings.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =1{1 booking in 90 days} other{{n} bookings in 90 days}}'**
  String earnBookings(int n);

  /// No description provided for @earnIdle.
  ///
  /// In en, this message translates to:
  /// **'Never rented yet'**
  String get earnIdle;

  /// No description provided for @earnIdleHint.
  ///
  /// In en, this message translates to:
  /// **'A boost puts the item at the top of search for a few days.'**
  String get earnIdleHint;

  /// No description provided for @earnIdleLine.
  ///
  /// In en, this message translates to:
  /// **'Listed {days} days · {n} views'**
  String earnIdleLine(int days, int n);

  /// No description provided for @earnBoosted.
  ///
  /// In en, this message translates to:
  /// **'Boosted'**
  String get earnBoosted;

  /// No description provided for @trustTRUSTED.
  ///
  /// In en, this message translates to:
  /// **'Trusted lister'**
  String get trustTRUSTED;

  /// No description provided for @trustRISING.
  ///
  /// In en, this message translates to:
  /// **'Rising lister'**
  String get trustRISING;

  /// No description provided for @trustNEW.
  ///
  /// In en, this message translates to:
  /// **'New lister'**
  String get trustNEW;

  /// No description provided for @trustAbout.
  ///
  /// In en, this message translates to:
  /// **'Levels come from five plain checks. All five makes a Trusted lister.'**
  String get trustAbout;

  /// No description provided for @trustTrustedBody.
  ///
  /// In en, this message translates to:
  /// **'ID checked, rentals done, good ratings, quick replies and time on Quickett. All five checks done.'**
  String get trustTrustedBody;

  /// No description provided for @trustFactId.
  ///
  /// In en, this message translates to:
  /// **'ID verified by Quickett'**
  String get trustFactId;

  /// No description provided for @trustFactNoId.
  ///
  /// In en, this message translates to:
  /// **'ID not verified yet'**
  String get trustFactNoId;

  /// No description provided for @trustFactRentals.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =0{No rentals completed yet} =1{1 rental completed} other{{n} rentals completed}}'**
  String trustFactRentals(int n);

  /// No description provided for @trustFactRating.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =1{Rated {rating} by 1 renter} other{Rated {rating} by {n} renters}}'**
  String trustFactRating(String rating, int n);

  /// No description provided for @trustFactReply.
  ///
  /// In en, this message translates to:
  /// **'Replies to {n}% of chats'**
  String trustFactReply(int n);

  /// No description provided for @trustChkID.
  ///
  /// In en, this message translates to:
  /// **'ID verified'**
  String get trustChkID;

  /// No description provided for @trustChkRENTALS.
  ///
  /// In en, this message translates to:
  /// **'{n} rentals completed'**
  String trustChkRENTALS(int n);

  /// No description provided for @trustChkRATING.
  ///
  /// In en, this message translates to:
  /// **'Rated {rating} or more by {n} renters'**
  String trustChkRATING(String rating, int n);

  /// No description provided for @trustChkREPLIES.
  ///
  /// In en, this message translates to:
  /// **'Replies to {n}% of chats'**
  String trustChkREPLIES(int n);

  /// No description provided for @trustChkMEMBER.
  ///
  /// In en, this message translates to:
  /// **'{days} days on Quickett'**
  String trustChkMEMBER(int days);

  /// No description provided for @trustDoIt.
  ///
  /// In en, this message translates to:
  /// **'Do it'**
  String get trustDoIt;

  /// No description provided for @strengthTitle.
  ///
  /// In en, this message translates to:
  /// **'Profile strength'**
  String get strengthTitle;

  /// No description provided for @strengthLeft.
  ///
  /// In en, this message translates to:
  /// **'{n} of {total} done. Finish all to become a Trusted lister.'**
  String strengthLeft(int n, int total);

  /// No description provided for @strengthTrusted.
  ///
  /// In en, this message translates to:
  /// **'You\'re a Trusted lister. Renters see this on your items.'**
  String get strengthTrusted;

  /// No description provided for @you.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get you;

  /// No description provided for @boostNoCredits.
  ///
  /// In en, this message translates to:
  /// **'Boosts come with some plans. You have no boost credits right now.'**
  String get boostNoCredits;

  /// No description provided for @earnIdleShareHint.
  ///
  /// In en, this message translates to:
  /// **'Share it on WhatsApp so more people nearby see it.'**
  String get earnIdleShareHint;

  /// No description provided for @phoneStepSub.
  ///
  /// In en, this message translates to:
  /// **'We will check if you already have an account.'**
  String get phoneStepSub;

  /// No description provided for @pwWelcomeBack.
  ///
  /// In en, this message translates to:
  /// **'Welcome back'**
  String get pwWelcomeBack;

  /// No description provided for @pwEnterFor.
  ///
  /// In en, this message translates to:
  /// **'Enter the password for +91 {number}'**
  String pwEnterFor(String number);

  /// No description provided for @pwLabel.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get pwLabel;

  /// No description provided for @pwSignIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get pwSignIn;

  /// No description provided for @pwForgot.
  ///
  /// In en, this message translates to:
  /// **'Forgot password?'**
  String get pwForgot;

  /// No description provided for @pwShow.
  ///
  /// In en, this message translates to:
  /// **'Show password'**
  String get pwShow;

  /// No description provided for @pwHide.
  ///
  /// In en, this message translates to:
  /// **'Hide password'**
  String get pwHide;

  /// No description provided for @signupTitle.
  ///
  /// In en, this message translates to:
  /// **'Create your account'**
  String get signupTitle;

  /// No description provided for @signupSub.
  ///
  /// In en, this message translates to:
  /// **'+91 {number} is new here. Fill this in, then we will send an OTP to check the number.'**
  String signupSub(String number);

  /// No description provided for @signupOtpNote.
  ///
  /// In en, this message translates to:
  /// **'Your account is made only after the OTP is checked.'**
  String get signupOtpNote;

  /// No description provided for @pwCreateLabel.
  ///
  /// In en, this message translates to:
  /// **'Create a password'**
  String get pwCreateLabel;

  /// No description provided for @pwConfirmLabel.
  ///
  /// In en, this message translates to:
  /// **'Type the password again'**
  String get pwConfirmLabel;

  /// No description provided for @pwMismatch.
  ///
  /// In en, this message translates to:
  /// **'The two passwords do not match'**
  String get pwMismatch;

  /// No description provided for @pwRuleLength.
  ///
  /// In en, this message translates to:
  /// **'8 to 64 characters'**
  String get pwRuleLength;

  /// No description provided for @pwRuleSpecial.
  ///
  /// In en, this message translates to:
  /// **'At least one special character, like @ # \$ !'**
  String get pwRuleSpecial;

  /// No description provided for @pwRuleNoPhone.
  ///
  /// In en, this message translates to:
  /// **'Not your mobile number'**
  String get pwRuleNoPhone;

  /// No description provided for @newPwTitle.
  ///
  /// In en, this message translates to:
  /// **'Set a new password'**
  String get newPwTitle;

  /// No description provided for @firstPwTitle.
  ///
  /// In en, this message translates to:
  /// **'Set a password'**
  String get firstPwTitle;

  /// No description provided for @newPwSub.
  ///
  /// In en, this message translates to:
  /// **'Your number is checked. Pick a password. Any other phone signed in to this account will be signed out.'**
  String get newPwSub;

  /// No description provided for @newPwSave.
  ///
  /// In en, this message translates to:
  /// **'Save and sign in'**
  String get newPwSave;

  /// No description provided for @pwSaved.
  ///
  /// In en, this message translates to:
  /// **'Password saved'**
  String get pwSaved;

  /// No description provided for @pwStartAgain.
  ///
  /// In en, this message translates to:
  /// **'Check my number again'**
  String get pwStartAgain;

  /// No description provided for @pwBadLogin.
  ///
  /// In en, this message translates to:
  /// **'The mobile number or password is wrong.'**
  String get pwBadLogin;

  /// No description provided for @pwTriesLeft.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 try left before a short lock.} other{{count} tries left before a short lock.}}'**
  String pwTriesLeft(int count);

  /// No description provided for @pwLocked.
  ///
  /// In en, this message translates to:
  /// **'Too many wrong passwords. Try again later, or tap \"Forgot password?\" to set a new one with an OTP.'**
  String get pwLocked;

  /// No description provided for @pwAccountExists.
  ///
  /// In en, this message translates to:
  /// **'This number already has an account. Go back and sign in with your password.'**
  String get pwAccountExists;

  /// No description provided for @pwNoAccount.
  ///
  /// In en, this message translates to:
  /// **'There is no account with this number. Sign up instead.'**
  String get pwNoAccount;

  /// No description provided for @pwPhoneMismatch.
  ///
  /// In en, this message translates to:
  /// **'The OTP was for a different number. Check the number and try again.'**
  String get pwPhoneMismatch;

  /// No description provided for @pwVerifyAgain.
  ///
  /// In en, this message translates to:
  /// **'Time ran out. Check your number with a new OTP.'**
  String get pwVerifyAgain;

  /// No description provided for @pwWeak.
  ///
  /// In en, this message translates to:
  /// **'Pick a harder password. Common ones like Password@123 are not allowed.'**
  String get pwWeak;

  /// No description provided for @pwWrongCurrent.
  ///
  /// In en, this message translates to:
  /// **'Your current password is wrong.'**
  String get pwWrongCurrent;

  /// No description provided for @pwSame.
  ///
  /// In en, this message translates to:
  /// **'Pick a password different from the current one.'**
  String get pwSame;

  /// No description provided for @pwSecurityNote.
  ///
  /// In en, this message translates to:
  /// **'We keep only a scrambled form of your password. Nobody at Quickett can see it.'**
  String get pwSecurityNote;

  /// No description provided for @changePwTitle.
  ///
  /// In en, this message translates to:
  /// **'Change password'**
  String get changePwTitle;

  /// No description provided for @changePwCurrent.
  ///
  /// In en, this message translates to:
  /// **'Current password'**
  String get changePwCurrent;

  /// No description provided for @changePwNew.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get changePwNew;

  /// No description provided for @changePwDone.
  ///
  /// In en, this message translates to:
  /// **'Password changed. Other phones are signed out.'**
  String get changePwDone;

  /// No description provided for @changePwNote.
  ///
  /// In en, this message translates to:
  /// **'Forgot the current one? Sign out and tap \"Forgot password?\" on the sign-in screen.'**
  String get changePwNote;

  /// No description provided for @calTitle.
  ///
  /// In en, this message translates to:
  /// **'When it\'s free'**
  String get calTitle;

  /// No description provided for @calPrev.
  ///
  /// In en, this message translates to:
  /// **'Previous month'**
  String get calPrev;

  /// No description provided for @calNext.
  ///
  /// In en, this message translates to:
  /// **'Next month'**
  String get calNext;

  /// No description provided for @calBooked.
  ///
  /// In en, this message translates to:
  /// **'Booked'**
  String get calBooked;

  /// No description provided for @calClosed.
  ///
  /// In en, this message translates to:
  /// **'Not available'**
  String get calClosed;

  /// No description provided for @calFree.
  ///
  /// In en, this message translates to:
  /// **'Free'**
  String get calFree;

  /// No description provided for @calManage.
  ///
  /// In en, this message translates to:
  /// **'Availability'**
  String get calManage;

  /// No description provided for @calManageBody.
  ///
  /// In en, this message translates to:
  /// **'Close the days you need the item yourself. Renters can\'t ask for those days, and the calendar on your item shows them as not available. Days already booked stay booked.'**
  String get calManageBody;

  /// No description provided for @calCloseDays.
  ///
  /// In en, this message translates to:
  /// **'Close some days'**
  String get calCloseDays;

  /// No description provided for @calCloseHelp.
  ///
  /// In en, this message translates to:
  /// **'Days you can\'t lend it'**
  String get calCloseHelp;

  /// No description provided for @calCloseSave.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get calCloseSave;

  /// No description provided for @calClosedToast.
  ///
  /// In en, this message translates to:
  /// **'Done. Those days are closed.'**
  String get calClosedToast;

  /// No description provided for @calOpenedToast.
  ///
  /// In en, this message translates to:
  /// **'Open again for bookings.'**
  String get calOpenedToast;

  /// No description provided for @calClosedList.
  ///
  /// In en, this message translates to:
  /// **'Closed by you'**
  String get calClosedList;

  /// No description provided for @calClosedNone.
  ///
  /// In en, this message translates to:
  /// **'Nothing closed. Every free day can be booked.'**
  String get calClosedNone;

  /// No description provided for @calOpenAgain.
  ///
  /// In en, this message translates to:
  /// **'Open again'**
  String get calOpenAgain;

  /// No description provided for @calNoFreeDays.
  ///
  /// In en, this message translates to:
  /// **'No free days in the next 6 months for this length.'**
  String get calNoFreeDays;

  /// No description provided for @reviewsAbout.
  ///
  /// In en, this message translates to:
  /// **'What renters say about {name}'**
  String reviewsAbout(String name);

  /// No description provided for @reviewsSeeAll.
  ///
  /// In en, this message translates to:
  /// **'See all {count}'**
  String reviewsSeeAll(int count);

  /// No description provided for @rentAgain.
  ///
  /// In en, this message translates to:
  /// **'Rent again'**
  String get rentAgain;

  /// No description provided for @pickupTitle.
  ///
  /// In en, this message translates to:
  /// **'Pickup point'**
  String get pickupTitle;

  /// No description provided for @pickupWaiting.
  ///
  /// In en, this message translates to:
  /// **'{name} will share where to collect it.'**
  String pickupWaiting(String name);

  /// No description provided for @pickupAskOwner.
  ///
  /// In en, this message translates to:
  /// **'Tell {name} exactly where to collect it. Only the two of you see this.'**
  String pickupAskOwner(String name);

  /// No description provided for @pickupShare.
  ///
  /// In en, this message translates to:
  /// **'Share pickup point'**
  String get pickupShare;

  /// No description provided for @pickupOpenMaps.
  ///
  /// In en, this message translates to:
  /// **'Open in Maps'**
  String get pickupOpenMaps;

  /// No description provided for @pickupOnlyYouTwo.
  ///
  /// In en, this message translates to:
  /// **'Only you and {name} see this. It goes away when the rental ends.'**
  String pickupOnlyYouTwo(String name);

  /// No description provided for @pickupSheetBody.
  ///
  /// In en, this message translates to:
  /// **'Write the gate, landmark or shop. {name} sees it in this rental; nobody else does. Please don\'t add phone numbers.'**
  String pickupSheetBody(String name);

  /// No description provided for @pickupHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. Gate 2 of Sector 14 market, next to the chemist'**
  String get pickupHint;

  /// No description provided for @pickupPinned.
  ///
  /// In en, this message translates to:
  /// **'Exact pin added'**
  String get pickupPinned;

  /// No description provided for @pickupNoPin.
  ///
  /// In en, this message translates to:
  /// **'No map pin (optional)'**
  String get pickupNoPin;

  /// No description provided for @pickupUseHere.
  ///
  /// In en, this message translates to:
  /// **'Use where I am'**
  String get pickupUseHere;

  /// No description provided for @pickupLocating.
  ///
  /// In en, this message translates to:
  /// **'Finding…'**
  String get pickupLocating;

  /// No description provided for @pickupLocationOff.
  ///
  /// In en, this message translates to:
  /// **'Location is off. You can still write the place.'**
  String get pickupLocationOff;

  /// No description provided for @pickupTooShort.
  ///
  /// In en, this message translates to:
  /// **'Write a little more so they can find it'**
  String get pickupTooShort;

  /// No description provided for @pickupSave.
  ///
  /// In en, this message translates to:
  /// **'Share with renter'**
  String get pickupSave;

  /// No description provided for @pickupRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove pickup point'**
  String get pickupRemove;
}

class _LDelegate extends LocalizationsDelegate<L> {
  const _LDelegate();

  @override
  Future<L> load(Locale locale) {
    return SynchronousFuture<L>(lookupL(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'hi'].contains(locale.languageCode);

  @override
  bool shouldReload(_LDelegate old) => false;
}

L lookupL(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return LEn();
    case 'hi':
      return LHi();
  }

  throw FlutterError(
    'L.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
