import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rentnook/core/format.dart';
import 'package:rentnook/data/models.dart';
import 'package:rentnook/l10n/app_localizations.dart';
import 'package:rentnook/core/api.dart';
import 'package:rentnook/screens/onboarding.dart';
import 'package:rentnook/screens/password.dart';
import 'package:rentnook/theme/theme.dart';
import 'package:rentnook/chat/chat_data.dart';
import 'package:rentnook/screens/availability.dart';
import 'package:rentnook/screens/discover.dart';
import 'package:rentnook/screens/rent_money.dart';
import 'package:rentnook/screens/rentals.dart';
import 'package:rentnook/widgets/banners.dart';
import 'package:rentnook/widgets/celebrate.dart';
import 'package:rentnook/widgets/common.dart';
import 'package:rentnook/widgets/item_card.dart';
import 'package:rentnook/widgets/splash_wordmark.dart';
import 'package:rentnook/widgets/wordmark_paths.dart';

Widget wrap(Widget child, {Locale locale = const Locale('en'), double scale = 1}) => ProviderScope(
      child: MaterialApp(
        theme: buildTheme(),
        locale: locale,
        supportedLocales: L.supportedLocales,
        localizationsDelegates: const [L.delegate, GlobalMaterialLocalizations.delegate, GlobalWidgetsLocalizations.delegate, GlobalCupertinoLocalizations.delegate],
        home: MediaQuery(data: MediaQueryData(size: const Size(360, 800), textScaler: TextScaler.linear(scale)), child: child),
      ),
    );

ListingCard sample() => ListingCard.fromJson({
      'id': 'a',
      'title': 'Canon 1500D with 18-55mm lens and a spare battery for weddings',
      'category': {'name': 'Cameras', 'nameHi': 'कैमरा', 'icon': 'camera'},
      'area': {'name': 'Gomti Nagar'},
      'rentDayPaise': 45000,
      'distanceKm': 2.5,
      'verified': true,
    });

AppBanner banner(String title, {String type = 'CATEGORY', String? value = 'c1', String? cta = 'See cameras'}) => AppBanner.fromJson({
      'id': title,
      'kind': 'BANNER',
      'title': title,
      'message': 'Rent any camera this week',
      'ctaLabel': cta,
      'imageUrl': 'http://localhost/none.webp',
      'width': 1200,
      'height': 600,
      'link': {'type': type, 'value': value},
    });

void main() {
  test('paid plans are off unless the server turns them on', () {
    expect(PublicSettings.fromJson({}).paidPlans, isFalse);
    expect(PublicSettings.fromJson({'features': {'whatsappButton': true}}).paidPlans, isFalse);
    expect(PublicSettings.fromJson({'features': {'whatsappButton': true, 'paidPlans': true}}).paidPlans, isTrue);
  });

  group('banners', () {
    test('a banner without a link is not tappable', () {
      expect(banner('a').hasLink, isTrue);
      expect(banner('b', type: 'NONE', value: null).hasLink, isFalse);
      expect(AppBanner.fromJson({'id': 'p', 'kind': 'POSTER', 'title': 'x', 'imageUrl': '', 'link': {'type': 'NONE', 'value': null}}).poster, isTrue);
    });
    testWidgets('carousel shows the title, message, button and one dot per banner', (t) async {
      await t.pumpWidget(wrap(Scaffold(body: BannerCarousel([banner('Diwali offer'), banner('Second one')], countViews: false))));
      await t.pump();
      expect(find.text('Diwali offer'), findsOneWidget);
      expect(find.text('Rent any camera this week'), findsOneWidget);
      expect(find.text('See cameras'), findsOneWidget);
      expect(find.byType(AnimatedContainer), findsNWidgets(2));
      await t.pumpWidget(const SizedBox());
    });
  });

  group('format', () {
    test('Indian rupee grouping', () {
      expect(rupees(12000000), '₹1,20,000');
      expect(rupees(79900), '₹799');
    });
    test('version compare for force update', () {
      expect(versionBelow('1.0.0', '1.0.1'), isTrue);
      expect(versionBelow('1.2.0', '1.1.9'), isFalse);
      expect(versionBelow('1.0.0+12', '1.0.0'), isFalse);
    });
  });

  testWidgets('A-02: Continue stays disabled until a valid number', (t) async {
    await t.pumpWidget(wrap(const PhoneScreen()));
    await t.pumpAndSettle();
    final button = find.widgetWithText(FilledButton, 'Continue');
    expect(t.widget<FilledButton>(button).onPressed, isNull);
    await t.enterText(find.byType(TextField), '5123456789'); // must start 6-9
    await t.tap(find.byType(Checkbox));
    await t.pump();
    expect(t.widget<FilledButton>(button).onPressed, isNull);
    await t.enterText(find.byType(TextField), '9876543210');
    await t.pump();
    expect(t.widget<FilledButton>(button).onPressed, isNotNull);
  });

  group('passwords', () {
    test('rules match the server: special character needed, capitals not', () {
      expect(PwRules.special('lowercase@only'), isTrue);
      expect(PwRules.special('chai pe charcha!'), isTrue);
      expect(PwRules.special('NoSpecial123'), isFalse);
      expect(PwRules.special('हिंदी नाम'), isFalse); // Hindi letters are letters
      expect(PwRules.special('मेरा#पासवर्ड1'), isTrue);
      expect(PwRules.length('a#b'), isFalse);
      expect(PwRules.length('a' * 65), isFalse);
      expect(PwRules.length('abcd#efg'), isTrue);
      expect(PwRules.notPhone('x9876543210#', '9876543210'), isFalse);
      expect(PwRules.notPhone('pw#543210', '9876543210'), isFalse);
      expect(PwRules.notPhone('safe#pass1', '9876543210'), isTrue);
    });

    test('server codes become plain words in the user\'s language', () async {
      final l = await L.delegate.load(const Locale('hi'));
      final bad = ApiException(ApiErrorKind.other, 'BAD_LOGIN', 'The mobile number or password is wrong. 2 tries left before a short lock.');
      expect(authErrorText(l, bad), contains('2 कोशिश'));
      expect(authErrorText(l, ApiException(ApiErrorKind.other, 'ACCOUNT_LOCKED', 'x')), l.pwLocked);
      expect(authErrorText(l, ApiException(ApiErrorKind.other, 'PHONE_MISMATCH', 'x')), l.pwPhoneMismatch);
    });

    testWidgets('A-03: sign-up button waits for a name and a password that meets the rules', (t) async {
      await t.pumpWidget(wrap(const SignupScreen(args: PasswordArgs('9876543210', null))));
      await t.pumpAndSettle();
      final button = find.widgetWithText(FilledButton, 'Send OTP');
      expect(t.widget<FilledButton>(button).onPressed, isNull);
      await t.enterText(find.byKey(const Key('signup-name')), 'Arjun Singh');
      await t.enterText(find.byKey(const Key('new-password')), 'nospecial12');
      await t.enterText(find.byKey(const Key('new-password-again')), 'nospecial12');
      await t.pump();
      expect(t.widget<FilledButton>(button).onPressed, isNull);
      await t.enterText(find.byKey(const Key('new-password')), 'chai#time22');
      await t.enterText(find.byKey(const Key('new-password-again')), 'chai#time2');
      await t.pump();
      expect(find.text('The two passwords do not match'), findsOneWidget);
      expect(t.widget<FilledButton>(button).onPressed, isNull);
      await t.enterText(find.byKey(const Key('new-password-again')), 'chai#time22');
      await t.pump();
      expect(t.widget<FilledButton>(button).onPressed, isNotNull);
      // The password is hidden by default.
      expect(t.widget<TextField>(find.byKey(const Key('new-password'))).obscureText, isTrue);
    });

    testWidgets('A-02: password screen offers "Forgot password?" and hides the number', (t) async {
      await t.pumpWidget(wrap(const PasswordScreen(args: PasswordArgs('9876543210', null))));
      await t.pumpAndSettle();
      expect(find.text('Forgot password?'), findsOneWidget);
      expect(find.textContaining('98XXXXXX10'), findsOneWidget);
      expect(find.textContaining('9876543210'), findsNothing);
      expect(t.widget<FilledButton>(find.widgetWithText(FilledButton, 'Sign in')).onPressed, isNull);
    });
  });

  testWidgets('Welcome screen has both ways in', (t) async {
    await t.pumpWidget(wrap(const WelcomeScreen()));
    await t.pumpAndSettle();
    expect(find.text('Continue with mobile number'), findsOneWidget);
    expect(find.text('Just browse'), findsOneWidget);
  });

  testWidgets('U5/U6: item card fits a 360 px phone at 130% text', (t) async {
    await t.pumpWidget(wrap(Scaffold(body: Padding(padding: const EdgeInsets.all(16), child: ItemCard(sample()))), scale: 1.3));
    await t.pump();
    expect(t.takeException(), isNull);
    expect(find.text('₹450/day'), findsOneWidget);
  });

  testWidgets('U7: Hindi strings render on the welcome screen', (t) async {
    await t.pumpWidget(wrap(const WelcomeScreen(), locale: const Locale('hi')));
    await t.pumpAndSettle();
    expect(find.text('मोबाइल नंबर से आगे बढ़ें'), findsOneWidget);
    expect(t.takeException(), isNull);
  });

  testWidgets('U10: icon-only save button has a label for TalkBack', (t) async {
    await t.pumpWidget(wrap(const Scaffold(body: SaveButton(id: 'a', saved: false))));
    expect(find.byTooltip('Save'), findsOneWidget);
  });

  testWidgets('status pills use fixed labels', (t) async {
    await t.pumpWidget(wrap(const Scaffold(body: Column(children: [StatusPill('LIVE'), StatusPill('REVIEW'), StatusPill('RENTED_OUT')]))));
    expect(find.text('Live'), findsOneWidget);
    expect(find.text('Under review'), findsOneWidget);
    expect(find.text('Rented out'), findsOneWidget);
  });

  testWidgets('celebrations run to the end for every level and close', (t) async {
    for (final level in Cheer.values) {
      await t.pumpWidget(wrap(Builder(builder: (c) => TextButton(onPressed: () => celebrate(c, level: level, title: 'Payment approved!', body: 'Quarterly is active.'), child: const Text('go')))));
      await t.tap(find.text('go'));
      await t.pump();
      await t.pump(const Duration(milliseconds: 600));
      expect(find.text('Payment approved!'), findsOneWidget);
      await t.pump(const Duration(seconds: 4));
      if (level == Cheer.big) {
        // Big waits for a tap, so people can enjoy it.
        expect(find.text('Payment approved!'), findsOneWidget);
        await t.tap(find.text('Done'));
      }
      await t.pumpAndSettle();
      expect(find.text('Payment approved!'), findsNothing);
    }
  });

  test('chat: mobile numbers are caught before sending, normal text is not', () {
    for (final t in ['9876543210', '+91 98765 43210', '98-7654-3210', 'nine eight seven six five four three two one zero', '९८७६५४३२१०', '９８７６５４３２１０']) {
      expect(looksLikeMobile(t), isTrue, reason: t);
    }
    // Same tricks the server catches (backend/src/lib/phone-guard.ts).
    for (final t in ['৯৮৭৬৫৪৩২১০', '9️⃣8️⃣7️⃣6️⃣5️⃣4️⃣3️⃣2️⃣1️⃣0️⃣', '❾❽❼❻❺❹❸❷❶⓿', '98 // 76 // 54 // 32 // 10', '98765 then 43210', '9a8b7c6d5e4f3g2h1i0', 'nineeight seven six five four three two one zero']) {
      expect(looksLikeMobile(t), isTrue, reason: t);
    }
    for (final t in ['Is it free on Saturday?', 'Rent 1500 per day, deposit 5000', 'From 12/12/2026 to 15/12/2026', 'No problem, see you at 7', '₹500 per day for 3 days', 'Available 7/12/2026 to 9/12/2026', 'Rent 700/day, 4000/week, 12000/month']) {
      expect(looksLikeMobile(t), isFalse, reason: t);
    }
  });

  test('chat: client ids are valid v4 uuids and do not repeat', () {
    final ids = {for (var i = 0; i < 200; i++) newClientId()};
    expect(ids, hasLength(200));
    expect(ids.every((id) => RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$').hasMatch(id)), isTrue);
  });

  testWidgets('ratings: new owners say so, stars can be picked', (t) async {
    await t.pumpWidget(wrap(const RatingLine(avg: null, count: 0)));
    expect(find.text('New on Quickett'), findsOneWidget);
    await t.pumpWidget(wrap(const RatingLine(avg: 4.75, count: 12)));
    expect(find.text('4.8'), findsOneWidget);
    expect(find.textContaining('12 ratings'), findsOneWidget);
    var picked = 0;
    await t.pumpWidget(wrap(StatefulBuilder(builder: (_, set) => Stars(picked.toDouble(), size: 30, onPick: (v) => set(() => picked = v)))));
    await t.tap(find.byType(GestureDetector).at(3));
    await t.pumpAndSettle();
    expect(picked, 4);
  });

  testWidgets('reply badge: hidden without data, plain words with data', (t) async {
    await t.pumpWidget(wrap(const ReplyLine(null)));
    expect(find.byType(Text), findsNothing);
    await t.pumpWidget(wrap(ReplyLine(ReplyBadge.from({'within': '1h', 'rate': 90}))));
    expect(find.text('Usually replies within an hour'), findsOneWidget);
    await t.pumpWidget(wrap(ReplyLine(ReplyBadge.from({'within': '10m', 'rate': 80})), locale: const Locale('hi')));
    expect(find.textContaining('10 मिनट'), findsOneWidget);
  });

  testWidgets('alerts: summary reads like a sentence', (t) async {
    late String s;
    await t.pumpWidget(wrap(Builder(builder: (c) {
      s = alertSummary(L.of(c), query: 'camera', category: 'Electronics', maxPaise: 50000, period: 'day', verified: true);
      return const SizedBox();
    })));
    expect(s, '“camera” · Electronics · up to ₹500/day · verified listers');
  });

  testWidgets('rental: new fields parse, report kinds come from the server', (t) async {
    final r = RentalInfo.fromJson({
      'id': 'r1', 'chatId': 'c1', 'role': 'seeker', 'listing': {'id': 'l1', 'title': 'Tent'}, 'otherName': 'Asha',
      'startDate': '2026-12-01', 'endDate': '2026-12-03', 'days': 3, 'rentPaise': 30000, 'depositPaise': 100000, 'note': null,
      'status': 'ACTIVE', 'handoverNote': null, 'returnNote': null, 'handoverPhotos': ['a', 'b'], 'returnPhotos': [],
      'handedAt': '2026-12-01T05:00:00.000Z', 'seekerCheck': 'PROBLEM', 'seekerCheckAt': '2026-12-01T06:00:00.000Z', 'seekerNote': 'Torn',
      'seekerPhotos': ['c'], 'returnCondition': null, 'depositReturned': null, 'photosRemoved': false,
      'issues': [{'id': 'i1', 'kind': 'NOT_AS_SHOWN', 'mine': true, 'status': 'OPEN', 'adminNote': null, 'createdAt': '2026-12-01T06:00:00.000Z'}],
      'myReview': null, 'theirReview': null,
      'can': {'check': false, 'report': ['NOT_AS_SHOWN'], 'markReturned': false},
    });
    expect(r.seekerCheck, 'PROBLEM');
    expect(r.reportKinds, ['NOT_AS_SHOWN']);
    expect(r.can['report'], isFalse); // the list is read through reportKinds, never as a flag
    expect(r.issues.single['kind'], 'NOT_AS_SHOWN');
    expect(r.isOwner, isFalse);
  });

  testWidgets('mini card fits a 150 px row at 130% text', (t) async {
    final c = ListingCard.fromJson({'id': 'x', 'shortId': 'x', 'title': 'Canon EOS 1500D with two lenses and bag', 'rentDayPaise': 50000, 'area': {'name': 'Gomti Nagar Extension'}, 'category': {'icon': 'camera'}});
    await t.pumpWidget(wrap(CardRow(title: 'Similar', items: [c]), scale: 1.3));
    expect(t.takeException(), isNull);
  });

  testWidgets('photo row: tapping the camera tile adds, the x removes', (t) async {
    var added = 0, removed = -1;
    await t.pumpWidget(wrap(Material(child: PhotoRow(photos: const [], onAdd: () => added++, onRemove: (i) => removed = i))));
    await t.tap(find.bySemanticsLabel('Photos of the item (up to 4)'));
    expect(added, 1);
    final png = base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
    await t.pumpWidget(wrap(Material(child: PhotoRow(photos: [png, png, png, png], onAdd: () => added++, onRemove: (i) => removed = i))));
    expect(find.bySemanticsLabel('Photos of the item (up to 4)'), findsNothing); // full at 4
    await t.tap(find.byType(IconButton).at(1));
    expect(removed, 1);
  });
  Json rentalJson({String role = 'owner', String status = 'ACTIVE', List<Json> payments = const [], Map<String, Object> can = const {}}) => {
        'id': 'r2', 'chatId': 'c1', 'role': role, 'listing': {'id': 'l1', 'title': 'Tent'}, 'otherName': 'Asha',
        'startDate': '2026-12-01', 'endDate': '2026-12-03', 'days': 3, 'rentPaise': 30000, 'depositPaise': 100000, 'note': null,
        'status': status, 'handoverNote': null, 'returnNote': null, 'handoverPhotos': [], 'returnPhotos': [], 'photosRemoved': false,
        'issues': [], 'myReview': null, 'theirReview': null, 'bookingRef': 'QK-1A2B3C4D', 'receiptNo': null, 'payOpensOn': '2026-11-30',
        'agreement': {'version': 'RA-2026-12', 'agreedAt': '2026-11-28T05:00:00.000Z'}, 'payments': payments,
        'can': {'agreement': true, ...can},
      };

  testWidgets('rent payments: lines parse; the lister confirms a UPI claim, sees ref last 4 only', (t) async {
    final r = RentalInfo.fromJson(rentalJson(payments: [
      {'kind': 'RENT', 'amountPaise': 30000, 'status': 'CLAIMED', 'method': 'UPI', 'utrLast4': '4321', 'claimedAt': null, 'receivedAt': null},
      {'kind': 'DEPOSIT', 'amountPaise': 100000, 'status': 'DUE', 'method': null, 'utrLast4': null, 'claimedAt': null, 'receivedAt': null},
    ], can: {'markPaid': true}));
    expect(r.payments.length, 2);
    expect(r.bookingRef, 'QK-1A2B3C4D');
    expect(r.agreedAt, isNotNull);
    await t.pumpWidget(wrap(Material(child: SingleChildScrollView(child: RentalMoney(r, onChanged: () {}))), scale: 1.3));
    expect(t.takeException(), isNull);
    expect(find.text('Got it'), findsOneWidget);
    expect(find.text('Not received'), findsOneWidget);
    expect(find.textContaining('4321'), findsOneWidget);
    expect(find.text('Mark as received'), findsOneWidget); // the deposit, still due
    expect(find.text('Rent receipt'), findsOneWidget);
  });

  testWidgets('rent payments: the renter waits for the lister and cannot mark anything', (t) async {
    final r = RentalInfo.fromJson(rentalJson(role: 'seeker', payments: [
      {'kind': 'RENT', 'amountPaise': 30000, 'status': 'CLAIMED', 'method': 'UPI', 'utrLast4': null, 'claimedAt': null, 'receivedAt': null},
    ], can: {'pay': false, 'markPaid': false}));
    await t.pumpWidget(wrap(Material(child: SingleChildScrollView(child: RentalMoney(r, onChanged: () {})))));
    expect(find.text('Paid. Waiting for Asha to confirm'), findsOneWidget);
    expect(find.text('Got it'), findsNothing);
    expect(find.text('Mark as received'), findsNothing);
  });

  testWidgets('trust chip: hidden without data, plain label with data, in Hindi too', (t) async {
    await t.pumpWidget(wrap(const TrustChip(null, name: 'Asha')));
    expect(find.byType(Container), findsNothing);
    final trust = {'level': 'TRUSTED', 'facts': {'verified': true, 'rentalsDone': 5, 'rating': {'avg': 4.8, 'count': 6}, 'replyRate': 90, 'memberSince': '2026-01'}};
    await t.pumpWidget(wrap(TrustChip(trust, name: 'Asha')));
    expect(find.text('Trusted lister'), findsOneWidget);
    await t.pumpWidget(wrap(TrustChip(trust, name: 'Asha'), locale: const Locale('hi')));
    expect(find.text('भरोसेमंद लिस्टर'), findsOneWidget);
  });

  test('availability: taken days are spread out, ranges cannot jump over them', () {
    final busy = busyDays([
      (start: '2027-01-10', end: '2027-01-12', kind: 'BOOKED'),
      (start: '2027-01-12', end: '2027-01-13', kind: 'CLOSED'),
    ]);
    expect(busy.length, 4);
    expect(busy[DateTime(2027, 1, 12)], 'BOOKED'); // booked wins when both
    expect(busy[DateTime(2027, 1, 13)], 'CLOSED');
    final rule = rangeRule(busy);
    expect(rule(DateTime(2027, 1, 11), null, null), isFalse);
    expect(rule(DateTime(2027, 1, 9), null, null), isTrue);
    expect(rule(DateTime(2027, 1, 15), DateTime(2027, 1, 5), null), isFalse); // would cover 10-13
    expect(rule(DateTime(2027, 1, 8), DateTime(2027, 1, 5), null), isTrue);
    expect(rangeFree(busy, DateTime(2027, 1, 8), 2), isTrue);
    expect(rangeFree(busy, DateTime(2027, 1, 8), 3), isFalse);
  });

  testWidgets('availability: calendar shows a month with a key, in Hindi too, at 130% text', (t) async {
    final now = DateTime.now();
    final busy = {DateTime(now.year, now.month, now.day): 'BOOKED'};
    await t.pumpWidget(wrap(Material(child: SingleChildScrollView(child: AvailabilityCalendar(busy: busy))), scale: 1.3));
    expect(t.takeException(), isNull);
    expect(find.text('Booked'), findsOneWidget);
    expect(find.text('Not available'), findsOneWidget);
    expect(find.byTooltip('Previous month'), findsOneWidget);
    await t.tap(find.byTooltip('Next month'));
    await t.pump();
    await t.pumpWidget(wrap(Material(child: SingleChildScrollView(child: AvailabilityCalendar(busy: busy))), locale: const Locale('hi')));
    expect(find.text('उपलब्ध नहीं'), findsOneWidget);
  });

  testWidgets('pickup: lister is asked to share it; renter waits; shared point has a Maps button', (t) async {
    final owner = RentalInfo.fromJson(rentalJson(status: 'CONFIRMED', can: {'setPickup': true}));
    await t.pumpWidget(wrap(Material(child: SingleChildScrollView(child: PickupBox(owner, onChanged: () {})))));
    expect(find.text('Share pickup point'), findsOneWidget);
    final seeker = RentalInfo.fromJson(rentalJson(role: 'seeker', status: 'CONFIRMED'));
    await t.pumpWidget(wrap(Material(child: SingleChildScrollView(child: PickupBox(seeker, onChanged: () {})))));
    expect(find.text('Asha will share where to collect it.'), findsOneWidget);
    final shared = RentalInfo.fromJson({
      ...rentalJson(role: 'seeker', status: 'ACTIVE'),
      'pickup': {'text': 'Gate 2, Sector 14 market', 'lat': 26.84, 'lng': 80.94, 'setAt': '2026-12-01T05:00:00.000Z'},
    });
    expect(shared.pickupLat, 26.84);
    await t.pumpWidget(wrap(Material(child: SingleChildScrollView(child: PickupBox(shared, onChanged: () {}))), scale: 1.3));
    expect(t.takeException(), isNull);
    expect(find.text('Gate 2, Sector 14 market'), findsOneWidget);
    expect(find.text('Open in Maps'), findsOneWidget);
    expect(find.text('Edit'), findsNothing); // only the lister edits
  });

  testWidgets('rent again: only the renter, only after the return and rating', (t) async {
    Future<void> show(RentalInfo r) => t.pumpWidget(wrap(Scaffold(body: SingleChildScrollView(child: RentalCard(r, onChanged: () {})))));
    await show(RentalInfo.fromJson(rentalJson(role: 'seeker', status: 'RETURNED')));
    expect(find.text('Rent again'), findsOneWidget);
    await show(RentalInfo.fromJson(rentalJson(role: 'owner', status: 'RETURNED')));
    expect(find.text('Rent again'), findsNothing);
    await show(RentalInfo.fromJson(rentalJson(role: 'seeker', status: 'RETURNED', can: {'review': true})));
    expect(find.text('Rent again'), findsNothing);
  });

  group('splash', () {
    test('every letter of the wordmark parses into a closed outline', () {
      for (final d in wordmarkGlyphs) {
        final p = parseFontPath(d);
        final m = p.computeMetrics().toList();
        expect(m, isNotEmpty);
        expect(m.every((c) => c.isClosed), isTrue);
      }
    });

    testWidgets('writes the word, then plays the exit, without errors', (tester) async {
      final write = AnimationController(vsync: const TestVSync(), duration: const Duration(seconds: 3));
      final exit = AnimationController(vsync: const TestVSync(), duration: const Duration(milliseconds: 480));
      await tester.pumpWidget(Directionality(
        textDirection: TextDirection.ltr,
        child: SplashWordmark(write: write, exit: exit, tagline: 'Rent anything, near you'),
      ));
      for (final v in [0.0, 0.2, 0.5, 0.8, 1.0]) {
        write.value = v;
        await tester.pump();
      }
      expect(find.text('Rent anything, near you'), findsOneWidget);
      exit.value = 1;
      await tester.pump();
      expect(tester.takeException(), isNull);
      write.dispose();
      exit.dispose();
    });
  });
}
