import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:truecaller_sdk/truecaller_sdk.dart';

/// Truecaller 1-tap sign-in (OAuth + PKCE). Android only, and only when the
/// Truecaller app is installed with a verified account. The app gets an
/// authorization code; the server swaps it with Truecaller for the number.
/// The SMS OTP screen stays the fallback for everyone else.
abstract final class TruecallerLogin {
  static bool _ready = false;

  static Future<bool> available() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return false;
    try {
      if (!_ready) {
        await TcSdk.initializeSDK(
          sdkOption: TcSdkOptions.OPTION_VERIFY_ONLY_TC_USERS,
          consentHeadingOption: TcSdkOptions.SDK_CONSENT_HEADING_LOG_IN_TO,
          ctaText: TcSdkOptions.CTA_TEXT_CONTINUE,
          footerType: TcSdkOptions.FOOTER_TYPE_ANOTHER_METHOD,
        );
        _ready = true;
      }
      return await TcSdk.isOAuthFlowUsable == true;
    } catch (_) {
      return false;
    }
  }

  /// Opens Truecaller's consent sheet. null when the person closed it, chose
  /// another method, or anything went wrong.
  static Future<({String code, String verifier})?> authorize() async {
    try {
      final verifier = await TcSdk.generateRandomCodeVerifier as String?;
      if (verifier == null) return null;
      final challenge = await TcSdk.generateCodeChallenge(verifier) as String?;
      if (challenge == null) return null;
      final r = Random.secure();
      final state = base64UrlEncode(List<int>.generate(16, (_) => r.nextInt(256))).replaceAll('=', '');
      await TcSdk.setCodeChallenge(challenge);
      await TcSdk.setOAuthScopes(['profile', 'phone', 'openid']);
      await TcSdk.setOAuthState(state);

      final done = Completer<({String code, String verifier})?>();
      final sub = TcSdk.streamCallbackData.listen((cb) {
        if (done.isCompleted) return;
        final data = cb.tcOAuthData;
        // The state must match, or this answer belongs to someone else's request.
        done.complete(cb.result == TcSdkCallbackResult.success && data != null && data.state == state ? (code: data.authorizationCode, verifier: verifier) : null);
      }, onError: (_) {
        if (!done.isCompleted) done.complete(null);
      });
      await TcSdk.getAuthorizationCode;
      final result = await done.future.timeout(const Duration(minutes: 2), onTimeout: () => null);
      await sub.cancel();
      return result;
    } catch (_) {
      return null;
    }
  }
}
