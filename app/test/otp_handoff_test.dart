import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:rentnook/core/phone_auth.dart';
import 'package:rentnook/l10n/app_localizations.dart';
import 'package:rentnook/screens/onboarding.dart';
import 'package:rentnook/screens/password.dart';
import 'package:rentnook/state/app_state.dart';
import 'package:rentnook/theme/theme.dart';

class _FakeAuth implements PhoneAuth {
  @override
  Future<String> sendCode(String e164, {void Function(String idToken)? onAutoToken}) async => 'v';
  @override
  Future<String> confirm(String verificationId, String code) async => 'pp_token';
  @override
  Future<void> signOut() async {}
}

void main() {
  // Forgot password: after the OTP the new-password screen must take typing.
  testWidgets('new password fields take typing after the OTP screen', (t) async {
    final router = GoRouter(initialLocation: '/otp', routes: [
      GoRoute(path: '/otp', builder: (_, _) => OtpScreen(args: OtpArgs('9876543210', 'v', null))),
      GoRoute(path: '/new-password', builder: (_, s) => NewPasswordScreen(args: s.extra! as NewPasswordArgs)),
    ]);
    await t.pumpWidget(ProviderScope(
      overrides: [phoneAuthProvider.overrideWithValue(_FakeAuth())],
      child: MaterialApp.router(
        theme: buildTheme(),
        supportedLocales: L.supportedLocales,
        localizationsDelegates: const [L.delegate, GlobalMaterialLocalizations.delegate, GlobalWidgetsLocalizations.delegate, GlobalCupertinoLocalizations.delegate],
        routerConfig: router,
      ),
    ));
    await t.pumpAndSettle();
    pendingAuth = const ResetIntent('9876543210');
    await t.enterText(find.byType(TextField), '123456');
    await t.pumpAndSettle();
    expect(find.byType(NewPasswordScreen), findsOneWidget);
    await t.tap(find.byKey(const Key('new-password')));
    await t.pump();
    expect(t.testTextInput.hasAnyClients, isTrue);
    await t.enterText(find.byKey(const Key('new-password')), 'monsoon2026!');
    await t.pump();
    final field = t.widget<TextField>(find.byKey(const Key('new-password')));
    expect(field.controller!.text, 'monsoon2026!');
  });
}
