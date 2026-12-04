import 'dart:typed_data';

import '../core/api.dart';
import 'models.dart';

/// Every API call the app makes, in one place (Appendix A).
class Repo {
  Repo(this.api);
  final Api api;

  // ---------------------------------------------------------------- auth / me
  /// "signup", "password" or "set-password" for this 10-digit number.
  Future<String> phoneNext(String phone) async => (await api.post('/auth/phone', {'phone': phone}, true))['next'] as String;
  Future<Json> passwordLogin(String phone, String password, {String? consentVersion}) =>
      api.post('/auth/login', {'phone': phone, 'password': password, 'consentVersion': ?consentVersion}, true);
  /// [phoneToken] proves the number (OTP or Truecaller), used once by the server.
  Future<Json> signup({required String phone, required String phoneToken, required String name, required String password, String? cityId, required String consentVersion, String? referralCode}) =>
      api.post('/auth/signup', {'phone': phone, 'phoneToken': phoneToken, 'name': name, 'password': password, 'cityId': ?cityId, 'consentVersion': consentVersion, 'referralCode': ?referralCode}, true);
  Future<Json> resetPassword(String phone, String phoneToken, String password) =>
      api.post('/auth/password/reset', {'phone': phone, 'phoneToken': phoneToken, 'password': password}, true);
  Future<void> changePassword(String current, String next) => api.post('/me/password', {'currentPassword': current, 'newPassword': next});
  /// Our own SMS OTP. [phone] is the 10-digit number.
  Future<void> otpSend(String phone) async => api.post('/auth/otp/send', {'phone': phone}, true);
  /// Returns a one-time phone token for sign-up or a password reset.
  Future<String> otpVerify(String phone, String code) async => (await api.post('/auth/otp/verify', {'phone': phone, 'code': code}, true))['phoneToken'] as String;
  /// Truecaller authorization code + PKCE verifier; the server checks them with Truecaller.
  Future<String> truecaller(String code, String verifier) async =>
      (await api.post('/auth/truecaller', {'authorizationCode': code, 'codeVerifier': verifier}, true))['phoneToken'] as String;
  /// Token from Truecaller's missed-call / SMS check (no Truecaller app).
  Future<String> truecallerNumber(String accessToken) async =>
      (await api.post('/auth/truecaller/number', {'accessToken': accessToken}, true))['phoneToken'] as String;
  Future<void> logout(String? fcmToken) => api.post('/auth/logout', {'fcmToken': ?fcmToken});
  Future<Me> me() async => Me.fromJson(await api.get('/me'));
  Future<Me> updateMe({String? name, String? cityId, String? language}) async =>
      Me.fromJson(await api.patch('/me', {'name': ?name, 'cityId': ?cityId, 'language': ?language}));
  Future<void> acceptConsent(String version) => api.post('/me/consents', {'version': version});
  Future<Json> requestDeletion(String idToken, String? reason) => api.post('/me/delete-request', {'idToken': idToken, if (reason != null && reason.isNotEmpty) 'reason': reason});

  // ---------------------------------------------------------------- catalogue
  Future<List<City>> cities() async => ((await api.get('/cities'))['items'] as List).map((e) => City.fromJson(e as Json)).toList();
  Future<List<Area>> areas(String cityId) async => ((await api.get('/cities/$cityId/areas'))['items'] as List).map((e) => Area.fromJson(e as Json)).toList();
  Future<void> joinWaitlist(String cityId) => api.post('/cities/$cityId/waitlist');
  Future<List<Category>> categories() async => ((await api.get('/categories'))['items'] as List).map((e) => Category.fromJson(e as Json)).toList();
  Future<({List<AppBanner> items, AppBanner? poster})> banners(String cityId) async {
    final r = await api.get('/banners', query: {'city': cityId});
    return (
      items: ((r['items'] as List?) ?? const []).map((e) => AppBanner.fromJson(e as Json)).toList(),
      poster: r['poster'] == null ? null : AppBanner.fromJson(r['poster'] as Json),
    );
  }

  Future<void> bannerEvent(String id, String type) async => api.post('/banners/$id/events', {'type': type});
  Future<PublicSettings> settings() async => PublicSettings.fromJson(await api.get('/settings/public'));

  // ---------------------------------------------------------------- listings
  Future<Page<ListingCard>> search(Map<String, dynamic> q) async {
    final r = await api.get('/listings', query: q, appCheck: true);
    return Page((r['items'] as List).map((e) => ListingCard.fromJson(e as Json)).toList(), r['nextCursor'] as String?, (r['total'] as num?)?.toInt());
  }

  Future<List<ListingCard>> featured(String cityId) async =>
      ((await api.get('/listings/featured', query: {'city': cityId}))['items'] as List).map((e) => ListingCard.fromJson(e as Json)).toList();
  Future<ListingDetail> listing(String id) async => ListingDetail.fromJson(await api.get('/listings/$id'));
  Future<String> contact(String id) async => (await api.post('/listings/$id/contact', null, true))['whatsappUrl'] as String;
  Future<Page<OwnListing>> mine([String? cursor]) async {
    final r = await api.get('/listings/mine', query: {'cursor': cursor, 'limit': 50});
    return Page((r['items'] as List).map((e) => OwnListing.fromJson(e as Json)).toList(), r['nextCursor'] as String?);
  }

  Future<Json> createListing(Json body) => api.post('/listings', body);
  Future<Json> updateListing(String id, Json body) => api.patch('/listings/$id', body);
  Future<void> deleteListing(String id) => api.delete('/listings/$id');
  Future<Json> listingStatus(String id, String action) => api.post('/listings/$id/status', {'action': action});
  Future<Json> shareCard(String id) => api.get('/listings/$id/share-card');

  /// sign → PUT to storage → complete. Returns the upload id to attach.
  Future<String> upload(String purpose, Uint8List bytes, String contentType, {void Function(double)? onProgress}) async {
    final sign = await api.post('/uploads/sign', {'purpose': purpose, 'contentType': contentType, 'sizeBytes': bytes.length});
    await api.putSigned(sign['url'] as String, (sign['headers'] as Map).map((k, v) => MapEntry('$k', '$v')), bytes, onProgress: onProgress);
    final id = sign['uploadId'] as String;
    await api.post('/uploads/$id/complete');
    return id;
  }

  // ---------------------------------------------------------------- engagement
  Future<Page<ListingCard>> favorites([String? cursor]) async {
    final r = await api.get('/favorites', query: {'cursor': cursor});
    return Page((r['items'] as List).map((e) => ListingCard.fromJson(e as Json)).toList(), r['nextCursor'] as String?);
  }

  Future<void> save(String id) => api.post('/favorites/$id');
  Future<void> unsave(String id) => api.delete('/favorites/$id');
  Future<void> report({String? listingId, String? userId, required String reason, String? note}) =>
      api.post('/reports', {'listingId': ?listingId, 'userId': ?userId, 'reason': reason, if (note != null && note.isNotEmpty) 'note': note});
  Future<void> block(String userId) => api.post('/blocks/$userId');

  // ---------------------------------------------------------------- recently viewed, similar, alerts
  List<ListingCard> _cards(Json r) => (r['items'] as List).map((e) => ListingCard.fromJson(e as Json)).toList();
  Future<List<ListingCard>> recentlyViewed() async => _cards(await api.get('/me/recently-viewed'));
  Future<void> clearRecentlyViewed() => api.delete('/me/recently-viewed');
  /// Guests: the ids kept on the phone, turned into live cards by the server.
  Future<List<ListingCard>> cards(List<String> ids) async => ids.isEmpty ? const [] : _cards(await api.get('/listings/cards', query: {'ids': ids.take(20).join(',')}));
  Future<List<ListingCard>> similar(String listingId) async => _cards(await api.get('/listings/$listingId/similar'));
  Future<int> depositSuggestion({int? rentDay, int? rentWeek, int? rentMonth}) async =>
      ((await api.get('/listings/deposit-suggestion', query: {'rentDay': ?rentDay, 'rentWeek': ?rentWeek, 'rentMonth': ?rentMonth}))['depositPaise'] as num).toInt();
  Future<SearchAlert> createAlert(Json body) async => SearchAlert.fromJson(await api.post('/alerts', body));
  Future<List<SearchAlert>> myAlerts() async => ((await api.get('/alerts/mine', query: {'limit': 50}))['items'] as List).map((e) => SearchAlert.fromJson(e as Json)).toList();
  Future<void> deleteAlert(String id) => api.delete('/alerts/$id');

  // ---------------------------------------------------------------- requests
  Future<Json> postRequest(Json body) => api.post('/requests', body);
  Future<List<Json>> myRequests() async => ((await api.get('/requests/mine'))['items'] as List).cast<Json>();
  Future<Json> requestDetail(String id) => api.get('/requests/$id');
  Future<String> replyToRequest(String id) async => (await api.post('/requests/$id/contact', null, true))['whatsappUrl'] as String;

  // ---------------------------------------------------------------- plans & payments
  Future<List<Plan>> plans() async => ((await api.get('/plans'))['items'] as List).map((e) => Plan.fromJson(e as Json)).toList();
  Future<Json> validateCoupon(String planId, String code) => api.post('/coupons/validate', {'planId': planId, 'couponCode': code});
  Future<Json> subscribe(String planId, {String? coupon}) => api.post('/subscriptions', {'planId': planId, 'couponCode': ?coupon}, true);
  Future<Json> listerSummary() => api.get('/me/lister-summary');
  Future<Payment> payment(String id) async => Payment.fromJson(await api.get('/payments/$id'));
  Future<List<Payment>> myPayments() async => ((await api.get('/payments/mine'))['items'] as List).map((e) => Payment.fromJson(e as Json)).toList();
  Future<Payment> submitProof(String id, String utr, String? screenshotId) async =>
      Payment.fromJson(await api.post('/payments/$id/proof', {'utr': utr, 'screenshotUploadId': ?screenshotId}, true));
  Future<Json> boost(String listingId, int days, {bool useCredit = false}) => api.post('/listings/$listingId/boost', {'days': days, if (useCredit) 'useCredit': true}, true);

  // ---------------------------------------------------------------- referral, notifications, shop, id
  Future<Json> referral() => api.get('/referral');
  Future<void> applyReferral(String code) => api.post('/referral/apply', {'code': code});
  Future<({List<AppNotification> items, int unread, String? next})> notifications([String? cursor]) async {
    final r = await api.get('/notifications', query: {'cursor': cursor});
    return (items: (r['items'] as List).map((e) => AppNotification.fromJson(e as Json)).toList(), unread: (r['unread'] as num).toInt(), next: r['nextCursor'] as String?);
  }

  Future<void> markRead({List<String>? ids, bool all = false}) => api.post('/notifications/read', all ? {'all': true} : {'ids': ids});
  Future<void> registerDevice(String token) => api.post('/devices', {'fcmToken': token, 'platform': 'android'});
  Future<Json> myShop() => api.get('/shops/me');
  Future<Json> saveShop(Json body) => api.put('/shops/me', body);
  Future<Json> shop(String id) => api.get('/shops/$id');
  Future<Json> idStatus() => api.get('/id-verifications/mine');
  Future<void> submitId(String uploadId) => api.post('/id-verifications', {'uploadId': uploadId});

  // ---------------------------------------------------------------- in-app chat
  Future<Json> startChat(String listingId) => api.post('/chats', {'listingId': listingId}, true);
  Future<Json> chats({String? cursor}) => api.get('/chats', query: {'cursor': ?cursor});
  Future<Json> chat(String id) => api.get('/chats/$id');
  Future<Json> chatMessages(String id, {String? before, String? after}) => api.get('/chats/$id/messages', query: {'before': ?before, 'after': ?after});
  Future<Json> sendChatMessage(String id, String clientId, String text) => api.post('/chats/$id/messages', {'clientId': clientId, 'text': text}, true);
  Future<void> chatSeen(String id) => api.post('/chats/$id/seen', {});
  Future<String> chatTicket() async => (await api.post('/chat/ws-ticket', {}))['ticket'] as String;

  // ---------------------------------------------------------------- rentals and ratings
  Future<List<Json>> chatRentals(String chatId) async => ((await api.get('/chats/$chatId/rentals'))['items'] as List).cast<Json>();
  Future<Json> proposeRental(String chatId, {required String startDate, required String endDate, int? rentPaise, int? depositPaise, String? note}) =>
      api.post('/chats/$chatId/rentals', {'startDate': startDate, 'endDate': endDate, 'rentPaise': ?rentPaise, 'depositPaise': ?depositPaise, if (note != null && note.isNotEmpty) 'note': note}, true);
  Future<Json> bookingRequest(String chatId, String clientId, {required String startDate, required String endDate}) =>
      api.post('/chats/$chatId/booking-request', {'clientId': clientId, 'startDate': startDate, 'endDate': endDate}, true);
  Future<Json> rentalAction(String id, String action, [Json body = const {}]) => api.post('/rentals/$id/$action', body, true);
  Future<Json> myRentals({String? cursor}) => api.get('/rentals', query: {'cursor': ?cursor});
  Future<Json> userReviews(String userId, {String? cursor, int? limit}) => api.get('/users/$userId/reviews', query: {'cursor': ?cursor, 'limit': ?limit});
  /// Days nobody can book: [kind] is BOOKED (a confirmed rental) or CLOSED (the lister closed them).
  Future<List<({String start, String end, String kind})>> booked(String listingId) async => ((await api.get('/listings/$listingId/booked'))['items'] as List)
      .map((e) => (start: (e as Json)['startDate'] as String, end: e['endDate'] as String, kind: (e['kind'] as String?) ?? 'BOOKED'))
      .toList();
  Future<Json> closedDays(String listingId, {String? cursor}) => api.get('/listings/$listingId/blocks', query: {'cursor': ?cursor, 'limit': 50});
  Future<Json> closeDays(String listingId, String startDate, String endDate) => api.post('/listings/$listingId/blocks', {'startDate': startDate, 'endDate': endDate}, true);
  Future<Json> openDays(String listingId, String blockId) => api.delete('/listings/$listingId/blocks/$blockId', true);
  /// Only the lister, only while the rental is confirmed or running. [lat]/[lng] go together or not at all.
  Future<Json> setPickup(String rentalId, String text, {double? lat, double? lng}) =>
      api.put('/rentals/$rentalId/pickup', {'text': text, if (lat != null && lng != null) ...{'lat': lat, 'lng': lng}}, true);
  Future<Json> clearPickup(String rentalId) => api.delete('/rentals/$rentalId/pickup', true);
  // ---------------------------------------------------------------- rent payments, documents, earnings, trust
  Future<Json> rentalAgreement(String id) => api.get('/rentals/$id/agreement');
  Future<Json> rentalPay(String id) => api.get('/rentals/$id/pay');
  /// [kind] is 'rent' or 'deposit'.
  Future<Json> claimPaid(String id, String kind, {String? utr}) => api.post('/rentals/$id/payments/$kind/paid', {if (utr != null && utr.isNotEmpty) 'utr': utr}, true);
  Future<Json> markReceived(String id, String kind, String method) => api.post('/rentals/$id/payments/$kind/received', {'method': method}, true);
  Future<Json> notReceived(String id, String kind) => api.post('/rentals/$id/payments/$kind/not-received', {}, true);
  /// Short-lived signed link to the agreement or receipt PDF.
  Future<Json> docLink(String id, String doc) => api.post('/rentals/$id/documents/$doc/link', {}, true);
  Future<Uint8List> download(String url) => api.bytes(url);
  Future<Json> payout() => api.get('/me/payout');
  Future<Json> savePayout(String upi, String name) => api.put('/me/payout', {'upi': upi, 'name': name}, true);
  Future<Json> removePayout() => api.delete('/me/payout', true);
  Future<Json> earnings([String? month]) => api.get('/me/earnings', query: {'month': ?month});
  Future<Json> myTrust() => api.get('/me/trust');
}
