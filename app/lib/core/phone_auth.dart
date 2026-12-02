import 'dart:async';

import 'package:firebase_app_check/firebase_app_check.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../data/repo.dart';
import 'api.dart';
import 'config.dart';

enum OtpError { invalidNumber, tooMany, network, wrongCode, expired, unknown }

class OtpException implements Exception {
  OtpException(this.error);
  final OtpError error;
}

/// Phone OTP. By default our backend sends and checks the code (MSG91 live,
/// a fixed dev code locally). Firebase phone auth when built with
/// OTP_VIA=firebase and Firebase values.
abstract class PhoneAuth {
  /// Starts verification; returns an opaque id for [confirm]. May complete
  /// on its own on Android (SMS auto-read), in which case [onAutoToken] fires.
  Future<String> sendCode(String e164, {void Function(String idToken)? onAutoToken});
  Future<String> confirm(String verificationId, String code);
  Future<void> signOut();

  static PhoneAuth create(Repo repo) => Config.otpVia == 'firebase' && Config.hasFirebase ? FirebasePhoneAuth() : ServerPhoneAuth(repo);
}

class FirebasePhoneAuth implements PhoneAuth {
  final _auth = FirebaseAuth.instance;

  @override
  Future<String> sendCode(String e164, {void Function(String idToken)? onAutoToken}) {
    final done = Completer<String>();
    _auth.verifyPhoneNumber(
      phoneNumber: e164,
      timeout: const Duration(seconds: 60),
      verificationCompleted: (cred) async {
        try {
          final r = await _auth.signInWithCredential(cred);
          final t = await r.user?.getIdToken(true);
          if (t != null) onAutoToken?.call(t);
        } catch (_) {}
      },
      verificationFailed: (e) {
        if (done.isCompleted) return;
        final code = e.code;
        done.completeError(OtpException(code == 'invalid-phone-number'
            ? OtpError.invalidNumber
            : code == 'too-many-requests' || code == 'quota-exceeded'
                ? OtpError.tooMany
                : code == 'network-request-failed'
                    ? OtpError.network
                    : OtpError.unknown));
      },
      codeSent: (id, _) => done.isCompleted ? null : done.complete(id),
      codeAutoRetrievalTimeout: (_) {},
    );
    return done.future;
  }

  @override
  Future<String> confirm(String verificationId, String code) async {
    try {
      final cred = PhoneAuthProvider.credential(verificationId: verificationId, smsCode: code);
      final r = await _auth.signInWithCredential(cred);
      final token = await r.user?.getIdToken(true);
      if (token == null) throw OtpException(OtpError.unknown);
      return token;
    } on FirebaseAuthException catch (e) {
      throw OtpException(e.code == 'invalid-verification-code'
          ? OtpError.wrongCode
          : e.code == 'session-expired'
              ? OtpError.expired
              : e.code == 'network-request-failed'
                  ? OtpError.network
                  : OtpError.unknown);
    }
  }

  @override
  Future<void> signOut() => _auth.signOut();
}

class ServerPhoneAuth implements PhoneAuth {
  ServerPhoneAuth(this._repo);
  final Repo _repo;

  /// The "verification id" is just the 10-digit number.
  @override
  Future<String> sendCode(String e164, {void Function(String idToken)? onAutoToken}) async {
    final number = e164.replaceFirst('+91', '');
    try {
      await _repo.otpSend(number);
      return number;
    } on ApiException catch (e) {
      throw OtpException(_map(e));
    }
  }

  @override
  Future<String> confirm(String verificationId, String code) async {
    try {
      return await _repo.otpVerify(verificationId, code);
    } on ApiException catch (e) {
      throw OtpException(_map(e));
    }
  }

  static OtpError _map(ApiException e) => switch (e.code) {
        'WRONG_CODE' => OtpError.wrongCode,
        'CODE_EXPIRED' => OtpError.expired,
        'TOO_MANY_TRIES' || 'OTP_COOLDOWN' || 'RATE_LIMITED' => OtpError.tooMany,
        'VALIDATION_FAILED' || 'BAD_REQUEST' => OtpError.invalidNumber,
        _ => e.kind == ApiErrorKind.offline ? OtpError.network : (e.kind == ApiErrorKind.rateLimited ? OtpError.tooMany : OtpError.unknown),
      };

  @override
  Future<void> signOut() async {}
}

/// App Check token for the backend's sensitive endpoints (login, contact,
/// payments). Play Integrity in release builds.
class AppCheckTokens {
  static Future<String?> get() async {
    if (!Config.hasFirebase) return 'dev-app-check';
    try {
      return await FirebaseAppCheck.instance.getToken();
    } catch (_) {
      return null;
    }
  }
}
