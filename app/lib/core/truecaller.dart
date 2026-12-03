import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:truecaller_sdk/truecaller_sdk.dart';

/// How Truecaller can help on this phone.
enum TcMode {
  /// Not Android, or the SDK is not set up: our own SMS OTP only.
  none,

  /// Truecaller app with a verified account: 1-tap consent sheet.
  oneTap,

  /// No Truecaller app: Truecaller checks the number with a missed call or
  /// its own SMS code. Free; India and Android only.
  numberCheck,
}

/// What Truecaller's number check is doing, for the verify screen.
sealed class TcEvent {
  const TcEvent();
}

class TcMissedCallComing extends TcEvent {
  const TcMissedCallComing(this.seconds);
  final int seconds;
}

class TcMissedCallReceived extends TcEvent {
  const TcMissedCallReceived();
}

class TcCodeSent extends TcEvent {
  const TcCodeSent(this.seconds);
  final int seconds;
}

class TcCodeRead extends TcEvent {
  const TcCodeRead(this.code);
  final String code;
}

/// Number confirmed. [accessToken] goes to the server, which asks Truecaller
/// whose number it is.
class TcDone extends TcEvent {
  const TcDone(this.accessToken);
  final String accessToken;
}

class TcFailed extends TcEvent {
  const TcFailed();
}

/// Truecaller sign-in. The app only ever hands the server a code or token;
/// the server checks it with Truecaller.
abstract final class TruecallerLogin {
  static TcMode? _mode;

  static Future<TcMode> mode() async {
    if (_mode != null) return _mode!;
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return _mode = TcMode.none;
    try {
      await TcSdk.initializeSDK(
        sdkOption: TcSdkOptions.OPTION_VERIFY_ALL_USERS,
        consentHeadingOption: TcSdkOptions.SDK_CONSENT_HEADING_LOG_IN_TO,
        ctaText: TcSdkOptions.CTA_TEXT_CONTINUE,
        footerType: TcSdkOptions.FOOTER_TYPE_ANOTHER_METHOD,
      );
      return _mode = await TcSdk.isOAuthFlowUsable == true ? TcMode.oneTap : TcMode.numberCheck;
    } catch (_) {
      return _mode = TcMode.none;
    }
  }

  /// 1-tap: opens Truecaller's consent sheet. null when the person closed it,
  /// chose another method, or anything went wrong.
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
        // The state must match, or this answer belongs to another request.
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

  // ---------------------------------------------------------------- number check (no Truecaller app)

  /// Progress of [startNumberCheck]. Listen before starting.
  static Stream<TcEvent> get events => TcSdk.streamCallbackData.map<TcEvent?>((cb) {
        int secs(String? ttl) => (double.tryParse(ttl ?? '') ?? 60).round();
        return switch (cb.result) {
          TcSdkCallbackResult.missedCallInitiated => TcMissedCallComing(secs(cb.ttl)),
          TcSdkCallbackResult.missedCallReceived => const TcMissedCallReceived(),
          TcSdkCallbackResult.otpInitiated || TcSdkCallbackResult.imOtpInitiated => TcCodeSent(secs(cb.ttl)),
          TcSdkCallbackResult.otpReceived || TcSdkCallbackResult.imOtpReceived => cb.otp == null ? null : TcCodeRead(cb.otp!),
          TcSdkCallbackResult.verificationComplete => cb.accessToken == null ? const TcFailed() : TcDone(cb.accessToken!),
          // Checked on this phone before: Truecaller gives the token straight away.
          TcSdkCallbackResult.verifiedBefore => cb.profile?.accessToken == null ? const TcFailed() : TcDone(cb.profile!.accessToken!),
          TcSdkCallbackResult.exception || TcSdkCallbackResult.failure => const TcFailed(),
          _ => null,
        };
      }).where((e) => e != null).cast<TcEvent>().handleError((_) {});

  /// Starts the check. The missed-call way needs call-log permissions, which
  /// this app does not take (Play policy and P4-05), so Truecaller sends its
  /// own free SMS code. If those permissions are ever added, the missed-call
  /// events below already work.
  static Future<bool> startNumberCheck(String tenDigits) async {
    try {
      await TcSdk.requestVerification(phoneNumber: tenDigits);
      return true;
    } catch (_) {
      return false;
    }
  }

  static (String, String) _split(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    return (parts.first, parts.skip(1).join(' '));
  }

  static Future<bool> finishMissedCall(String name) async {
    final (first, last) = _split(name);
    try {
      await TcSdk.verifyMissedCall(firstName: first, lastName: last);
      return true;
    } catch (_) {
      return false;
    }
  }

  static Future<bool> finishCode(String name, String code) async {
    final (first, last) = _split(name);
    try {
      await TcSdk.verifyOtp(firstName: first, lastName: last, otp: code);
      return true;
    } catch (_) {
      return false;
    }
  }
}
