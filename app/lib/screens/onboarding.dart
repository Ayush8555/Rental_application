import 'dart:async';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../theme/icons.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/api.dart';
import '../core/config.dart';
import '../core/format.dart';
import '../core/phone_auth.dart';
import '../core/truecaller.dart';
import '../data/models.dart';
import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/tokens.dart';
import '../widgets/logo.dart';
import '../widgets/celebrate.dart';
import '../widgets/common.dart';

// ---------------------------------------------------------------- A-01 Splash and Welcome

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});
  @override
  ConsumerState<SplashScreen> createState() => _SplashState();
}

class _SplashState extends ConsumerState<SplashScreen> {
  @override
  void initState() {
    super.initState();
    unawaited(_start());
  }

  Future<void> _start() async {
    // Session check reads tokens only from secure storage; capped at 1.5 s.
    final restore = ref.read(sessionProvider.notifier).restore();
    final settings = ref.read(settingsProvider.future).timeout(const Duration(milliseconds: 1500)).then<PublicSettings?>((s) => s).catchError((_) => null);
    await Future.any([Future.wait([restore, settings]), Future<void>.delayed(const Duration(milliseconds: 1500))]);
    if (!mounted) return;
    final s = await settings;
    if (!mounted) return;
    if (s != null && versionBelow(Config.appVersion, s.minAppVersion)) return context.go('/update');
    final session = ref.read(sessionProvider);
    if (session.signedIn) {
      if (session.me?.consentRequired ?? false) return context.go('/policy-update');
      if (session.me?.needsProfile ?? false) return context.go('/profile-setup');
      return context.go('/home');
    }
    context.go(await ref.read(storeProvider).introSeen ? '/welcome' : '/intro');
  }

  @override
  Widget build(BuildContext context) => const Scaffold(
        backgroundColor: C.primary,
        body: Center(child: _Logo(size: 72, onTeal: true)),
      );
}

class _Logo extends StatelessWidget {
  const _Logo({this.size = 48, this.onTeal = false});
  final double size;
  final bool onTeal;
  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(color: onTeal ? C.surface : C.primary, borderRadius: BorderRadius.circular(size * 0.28)),
        alignment: Alignment.center,
        child: LogoMark(size: size * 0.72, ring: onTeal ? C.primary : C.onPrimary, hole: onTeal ? C.surface : C.primary),
      );
}

// ---------------------------------------------------------------- first-run intro (3 slides)

class IntroScreen extends ConsumerStatefulWidget {
  const IntroScreen({super.key});
  @override
  ConsumerState<IntroScreen> createState() => _IntroState();
}

class _IntroState extends ConsumerState<IntroScreen> {
  final _pages = PageController();
  int _i = 0;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  Future<void> _done() async {
    await ref.read(storeProvider).markIntroSeen();
    if (mounted) context.go('/welcome');
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final slides = [(l.intro1Title, l.intro1Body, const _ArtRent()), (l.intro2Title, l.intro2Body, const _ArtChat()), (l.intro3Title, l.intro3Body, const _ArtEarn())];
    final last = _i == slides.length - 1;
    return Scaffold(
      backgroundColor: C.background,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(S.screen, S.s3, S.screen, 0),
              child: Row(
                children: [
                  const _Logo(size: 36),
                  const SizedBox(width: S.s2),
                  Text(l.appName, style: T.h3.copyWith(fontSize: 18)),
                  const Spacer(),
                  AnimatedOpacity(
                    opacity: last ? 0 : 1,
                    duration: M.fast,
                    child: TextButton(
                      onPressed: last ? null : _done,
                      style: TextButton.styleFrom(
                        backgroundColor: C.surface,
                        minimumSize: const Size(72, 40),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(R.pill),
                          side: const BorderSide(color: C.line),
                        ),
                      ),
                      child: Text(l.skip, style: T.strong.copyWith(color: C.primary)),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: PageView.builder(
                controller: _pages,
                itemCount: slides.length,
                onPageChanged: (i) => setState(() => _i = i),
                itemBuilder: (_, i) {
                  final (title, body, art) = slides[i];
                  return Padding(
                    padding: const EdgeInsets.symmetric(horizontal: S.s6),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Spacer(flex: 2),
                        SizedBox(height: 240, child: Center(child: art)),
                        const SizedBox(height: S.s8),
                        Text(title, textAlign: TextAlign.center, style: T.h1),
                        const SizedBox(height: S.s3),
                        Text(
                          body,
                          textAlign: TextAlign.center,
                          style: T.body15.copyWith(color: C.ink2, fontSize: 16, height: 1.5),
                        ),
                        const Spacer(flex: 3),
                      ],
                    ),
                  );
                },
              ),
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                for (var d = 0; d < slides.length; d++)
                  AnimatedContainer(
                    duration: M.normal,
                    curve: M.curve,
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    width: d == _i ? 26 : 8,
                    height: 8,
                    decoration: BoxDecoration(color: d == _i ? C.primary : C.inputLine, borderRadius: BorderRadius.circular(R.pill)),
                  ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(S.s6, S.s6, S.s6, S.s6),
              child: Semantics(
                button: true,
                child: Btn(
                  last ? l.getStarted : l.next,
                  icon: PhosphorIconsRegular.arrowRight,
                  iconAfter: true,
                  onPressed: last ? _done : () => _pages.nextPage(duration: M.normal * 1.6, curve: Curves.easeOutCubic),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Soft circle behind every illustration so the three slides feel like a set.
class _ArtBase extends StatelessWidget {
  const _ArtBase({required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => SizedBox(
    width: 260,
    height: 240,
    child: Stack(
      alignment: Alignment.center,
      clipBehavior: Clip.none,
      children: [
        Container(
          width: 210,
          height: 210,
          decoration: const BoxDecoration(color: C.primarySoft, shape: BoxShape.circle),
        ),
        ...children,
      ],
    ),
  );
}

class _Tile extends StatelessWidget {
  const _Tile(this.icon, {this.size = 64, this.fg = C.primary, this.bg = C.surface, this.turn = 0});
  final IconData icon;
  final double size, turn;
  final Color fg, bg;
  @override
  Widget build(BuildContext context) => Transform.rotate(
    angle: turn,
    child: Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(size * 0.26),
        border: Border.all(color: C.line),
        boxShadow: const [BoxShadow(color: C.shadow, blurRadius: 18, offset: Offset(0, 8))],
      ),
      child: Icon(icon, color: fg, size: size * 0.48),
    ),
  );
}

/// Slide 1: things people rent, scattered around a map pin.
class _ArtRent extends StatelessWidget {
  const _ArtRent();
  @override
  Widget build(BuildContext context) => const _ArtBase(
    children: [
      Positioned(left: 18, top: 28, child: _Tile(PhosphorIconsRegular.camera, turn: -0.12)),
      Positioned(right: 20, top: 16, child: _Tile(PhosphorIconsRegular.armchair, size: 70, fg: C.goldInk, turn: 0.1)),
      Positioned(left: 34, bottom: 22, child: _Tile(PhosphorIconsRegular.wrench, size: 58, fg: C.ink2, turn: 0.08)),
      Positioned(right: 30, bottom: 30, child: _Tile(PhosphorIconsRegular.confetti, size: 60, fg: C.primary, turn: -0.1)),
      _Tile(PhosphorIconsFill.mapPin, size: 84, fg: C.surface, bg: C.primary),
    ],
  );
}

/// Slide 2: a small chat between a seeker and an owner.
class _ArtChat extends StatelessWidget {
  const _ArtChat();
  Widget _bubble(String text, {required bool mine}) => Container(
    constraints: const BoxConstraints(maxWidth: 190),
    padding: const EdgeInsets.symmetric(horizontal: S.s3, vertical: S.s2 + 2),
    decoration: BoxDecoration(
      color: mine ? C.primary : C.surface,
      border: mine ? null : Border.all(color: C.line),
      borderRadius: BorderRadius.only(topLeft: const Radius.circular(16), topRight: const Radius.circular(16), bottomLeft: Radius.circular(mine ? 16 : 4), bottomRight: Radius.circular(mine ? 4 : 16)),
      boxShadow: const [BoxShadow(color: C.shadow, blurRadius: 14, offset: Offset(0, 6))],
    ),
    child: Text(text, style: T.secondary.copyWith(color: mine ? C.surface : C.ink, fontSize: 14)),
  );
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return _ArtBase(
      children: [
        Positioned(left: 4, top: 34, child: _bubble(l.introAsk, mine: false)),
        Positioned(right: 4, top: 104, child: _bubble(l.introReply, mine: true)),
        Positioned(
          left: 22,
          bottom: 20,
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: S.s3, vertical: S.s2),
                decoration: BoxDecoration(
                  color: C.surface,
                  borderRadius: BorderRadius.circular(R.pill),
                  border: Border.all(color: C.line),
                ),
                child: Row(
                  children: [
                    const Icon(PhosphorIconsFill.sealCheck, size: 16, color: C.primary),
                    const SizedBox(width: S.s1),
                    Text(
                      l.introPrivate,
                      style: T.label.copyWith(color: C.ink, fontWeight: FontWeight.w600),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Slide 3: a listing card with a price tag and an earnings chip.
class _ArtEarn extends StatelessWidget {
  const _ArtEarn();
  @override
  Widget build(BuildContext context) => _ArtBase(
    children: [
      Container(
        width: 176,
        padding: const EdgeInsets.all(S.s3),
        decoration: BoxDecoration(
          color: C.surface,
          borderRadius: BorderRadius.circular(R.tile),
          border: Border.all(color: C.line),
          boxShadow: const [BoxShadow(color: C.shadow, blurRadius: 22, offset: Offset(0, 10))],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              height: 86,
              decoration: BoxDecoration(color: C.primarySoft, borderRadius: BorderRadius.circular(R.input)),
              child: const Center(child: Icon(PhosphorIconsRegular.camera, size: 40, color: C.primary)),
            ),
            const SizedBox(height: S.s2),
            const Text('Canon DSLR', style: T.strong),
            const Text('₹600/day', style: T.price),
          ],
        ),
      ),
      Positioned(
        right: 6,
        top: 26,
        child: Transform.rotate(
          angle: 0.12,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: S.s3, vertical: S.s2),
            decoration: BoxDecoration(color: C.success, borderRadius: BorderRadius.circular(R.input)),
            child: Text('+ ₹3,600', style: T.strong.copyWith(color: C.onPrimary)),
          ),
        ),
      ),
      const Positioned(left: 0, top: 30, child: _Tile(PhosphorIconsRegular.currencyInr, size: 54, turn: -0.12)),
    ],
  );
}

class WelcomeScreen extends ConsumerWidget {
  const WelcomeScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    Widget benefit(IconData i, String t) => Padding(
          padding: const EdgeInsets.only(bottom: S.s4),
          child: Row(children: [
            IconTile(i, size: 32, fg: C.surface, bg: C.onPrimarySoft),
            const SizedBox(width: S.s3),
            Expanded(child: Text(t, style: T.body15.copyWith(color: C.surface))),
          ]),
        );
    return Scaffold(
      backgroundColor: C.primary,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(S.s6, S.s6, S.s6, S.screen),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const _Logo(size: 64, onTeal: true),
              const Spacer(),
              _LangSwitch(),
            ]),
            const SizedBox(height: S.s8),
            Text(l.appName, style: T.h1.copyWith(fontSize: 40, color: C.surface)),
            const SizedBox(height: S.s2),
            Container(width: 48, height: 3, decoration: BoxDecoration(color: C.onPrimaryMuted, borderRadius: BorderRadius.circular(R.pill))),
            const SizedBox(height: S.s3),
            Text(l.tagline, style: T.body15.copyWith(fontSize: 18, color: C.onPrimaryMuted)),
            const SizedBox(height: S.s8),
            benefit(PhosphorIconsRegular.magnifyingGlass, l.benefitFind),
            benefit(PhosphorIconsRegular.whatsappLogo, l.benefitChat),
            benefit(PhosphorIconsRegular.currencyInr, l.benefitEarn),
            const Spacer(),
            Btn(l.continueWithMobile, kind: BtnKind.light, onPressed: () => context.push('/login')),
            const SizedBox(height: S.s2),
            SizedBox(
              width: double.infinity,
              child: TextButton(
                style: TextButton.styleFrom(minimumSize: const Size(S.touch, S.touch)),
                onPressed: () => context.go('/choose-city?guest=1'),
                child: Text(l.justBrowse, style: T.strong.copyWith(color: C.surface)),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

class _LangSwitch extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final hindi = ref.watch(hindiProvider);
    return TextButton(
      onPressed: () => ref.read(sessionProvider.notifier).setGuestLanguage(hindi ? 'en' : 'hi'),
      child: Text(hindi ? 'English' : 'हिंदी', style: T.strong.copyWith(color: C.surface)),
    );
  }
}

// ---------------------------------------------------------------- force update

class ForceUpdateScreen extends StatelessWidget {
  const ForceUpdateScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return Scaffold(
      backgroundColor: C.surface,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(S.screen),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Spacer(),
            const Icon(PhosphorIconsRegular.arrowCircleUp, size: 48, color: C.primary),
            const SizedBox(height: S.s4),
            Text(l.updateTitle, style: T.h1),
            const SizedBox(height: S.s2),
            Text(l.updateBody, style: T.body15.copyWith(color: C.ink2)),
            const Spacer(),
            Btn(l.updateButton, onPressed: () => launchUrl(Uri.parse(Config.playStoreUrl), mode: LaunchMode.externalApplication)),
          ]),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- Privacy policy changed

/// Shown to a signed-in person whose last accepted privacy version is older
/// than the current one. They accept again or sign out; nothing else.
class PolicyUpdateScreen extends ConsumerStatefulWidget {
  const PolicyUpdateScreen({super.key});
  @override
  ConsumerState<PolicyUpdateScreen> createState() => _PolicyUpdateState();
}

class _PolicyUpdateState extends ConsumerState<PolicyUpdateScreen> {
  bool _busy = false;

  Future<void> _accept() async {
    setState(() => _busy = true);
    try {
      final s = await ref.read(settingsProvider.future);
      await ref.read(repoProvider).acceptConsent(s.privacyVersion);
      // restore() reloads the profile even if this screen was opened directly.
      await ref.read(sessionProvider.notifier).restore();
      if (!mounted) return;
      final me = ref.read(sessionProvider).me;
      context.go(me?.needsProfile ?? false ? '/profile-setup' : '/home');
    } catch (e) {
      // Settings may be cached with an old version: fetch fresh next time.
      ref.invalidate(settingsProvider);
      if (mounted) toast(context, errorText(L.of(context), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _signOut() async {
    String? fcm;
    try {
      if (Config.hasFirebase) fcm = await FirebaseMessaging.instance.getToken();
    } catch (_) {}
    await ref.read(sessionProvider.notifier).signOut(fcmToken: fcm);
    if (mounted) context.go('/welcome');
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final url = ref.watch(settingsProvider).value?.privacyUrl ?? '${Config.webUrl}/privacy';
    Widget point(IconData icon, String text) => Padding(
          padding: const EdgeInsets.only(bottom: S.s4),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Icon(icon, size: 22, color: C.primary),
            const SizedBox(width: S.s3),
            Expanded(child: Text(text, style: T.body15)),
          ]),
        );
    return PopScope(
      canPop: false,
      child: Scaffold(
        backgroundColor: C.surface,
        body: SafeArea(
          child: ListView(padding: const EdgeInsets.all(S.screen), children: [
            const SizedBox(height: S.s8),
            const Icon(PhosphorIconsRegular.shieldCheck, size: 44, color: C.primary),
            const SizedBox(height: S.s4),
            Text(l.policyTitle, style: T.h1),
            const SizedBox(height: S.s2),
            Text(l.policyBody, style: T.body15.copyWith(color: C.ink2)),
            const SizedBox(height: S.s6),
            point(PhosphorIconsRegular.clock, l.policyPoint1),
            point(PhosphorIconsRegular.chatsCircle, l.policyPoint2),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
                icon: const Icon(PhosphorIconsRegular.fileText, size: 18),
                label: Text(l.policyRead),
              ),
            ),
            const SizedBox(height: S.s8),
            Btn(l.policyAccept, loading: _busy, onPressed: _busy ? null : _accept),
            const SizedBox(height: S.s2),
            Btn(l.policySignOut, kind: BtnKind.text, onPressed: _busy ? null : _signOut),
          ]),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- A-02 Sign in — mobile number

class PhoneScreen extends ConsumerStatefulWidget {
  const PhoneScreen({super.key, this.next});
  final String? next;
  @override
  ConsumerState<PhoneScreen> createState() => _PhoneState();
}

class _PhoneState extends ConsumerState<PhoneScreen> {
  final _ctrl = TextEditingController();
  final _focus = FocusNode();
  bool _consent = false;
  bool _nudge = false;
  bool _sending = false;
  bool _tcBusy = false;
  TcMode _mode = TcMode.none;
  bool get _truecaller => _mode == TcMode.oneTap;
  String? _error;

  bool get _valid => RegExp(r'^[6-9]\d{9}$').hasMatch(_ctrl.text);

  @override
  void initState() {
    super.initState();
    unawaited(_checkTruecaller());
  }

  @override
  void dispose() {
    _ctrl.dispose();
    _focus.dispose();
    super.dispose();
  }

  /// Truecaller is used only when the server has it on and the phone can do it.
  Future<void> _checkTruecaller() async {
    final settings = await ref.read(settingsProvider.future).catchError((_) => ref.read(settingsProvider).requireValue);
    if (!settings.truecallerLogin) return;
    final mode = await TruecallerLogin.mode();
    if (mounted) setState(() => _mode = mode);
  }

  bool _consentOk() {
    if (_consent) return true;
    setState(() => _nudge = true);
    unawaited(HapticFeedback.lightImpact());
    return false;
  }

  Future<void> _withTruecaller() async {
    if (!_consentOk() || _tcBusy) return;
    final l = L.of(context);
    setState(() {
      _tcBusy = true;
      _error = null;
    });
    try {
      final got = await TruecallerLogin.authorize();
      if (!mounted) return;
      if (got == null) {
        // Closed the sheet or picked "another method": straight to the number.
        _focus.requestFocus();
        return;
      }
      final token = await ref.read(repoProvider).truecaller(got.code, got.verifier);
      if (!mounted) return;
      await finishSignIn(context, ref, token, widget.next);
    } on ApiException catch (e) {
      setState(() => _error = e.code == 'ACCOUNT_BLOCKED'
          ? l.accountBlocked
          : e.kind == ApiErrorKind.offline
              ? l.networkError
              : l.truecallerFailed);
      _focus.requestFocus();
    } finally {
      if (mounted) setState(() => _tcBusy = false);
    }
  }

  Future<void> _send() async {
    final l = L.of(context);
    if (!_valid) return setState(() => _error = l.invalidMobile);
    if (!_consentOk()) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    final number = _ctrl.text;
    if (_mode != TcMode.none) {
      // Free check by Truecaller: it sends its own SMS code.
      unawaited(context.push('/verify-number', extra: OtpArgs(number, '', widget.next)));
      return;
    }
    try {
      final auth = ref.read(phoneAuthProvider);
      final id = await auth.sendCode('+91$number', onAutoToken: (token) => _autoSignIn(token));
      if (!mounted) return;
      await context.push('/otp', extra: OtpArgs(number, id, widget.next));
    } on OtpException catch (e) {
      setState(() => _error = switch (e.error) {
            OtpError.invalidNumber => l.invalidMobile,
            OtpError.tooMany => l.tooManyAttempts,
            OtpError.network => l.networkError,
            _ => l.somethingWrong,
          });
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _autoSignIn(String token) async {
    if (!mounted) return;
    await finishSignIn(context, ref, token, widget.next);
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final settings = ref.watch(settingsProvider).value;
    TapGestureRecognizer link(String? url) => TapGestureRecognizer()..onTap = () => url == null ? null : launchUrl(Uri.parse(url));
    final consentColor = _nudge && !_consent ? C.danger : C.ink;
    return Scaffold(
      appBar: AppBar(),
      backgroundColor: C.surface,
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.all(S.screen), children: [
          Text(_truecaller ? l.loginTitle : l.enterMobileTitle, style: T.h1),
          if (_truecaller) ...[
            const SizedBox(height: S.s1),
            Text(l.loginSub, style: T.body15.copyWith(color: C.ink2)),
            const SizedBox(height: S.s5),
            Btn(l.truecallerContinue, icon: PhosphorIconsRegular.phoneCall, loading: _tcBusy, onPressed: _sending ? null : _withTruecaller),
            const SizedBox(height: S.s2),
            Text(l.truecallerNote, style: T.secondary, textAlign: TextAlign.center),
            const SizedBox(height: S.s5),
            Row(children: [
              const Expanded(child: Divider(color: C.line)),
              Padding(padding: const EdgeInsets.symmetric(horizontal: S.s3), child: Text(l.orUseNumber, style: T.secondary)),
              const Expanded(child: Divider(color: C.line)),
            ]),
            const SizedBox(height: S.s4),
          ] else
            const SizedBox(height: S.s5),
          TextField(
            controller: _ctrl,
            focusNode: _focus,
            autofocus: !_truecaller,
            keyboardType: TextInputType.phone,
            maxLength: 10,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            style: T.digits.copyWith(fontSize: 17),
            onChanged: (_) => setState(() => _error = null),
            decoration: InputDecoration(
              prefixIcon: Padding(padding: const EdgeInsets.fromLTRB(S.s3, 0, S.s2, 0), child: Center(widthFactor: 1, child: Text('+91', style: T.digits.copyWith(fontSize: 17, color: C.ink2)))),
              hintText: l.mobileHint,
              counterText: '',
              errorText: _error,
              errorMaxLines: 2,
            ),
          ),
          const SizedBox(height: S.s3),
          InkWell(
            onTap: () => setState(() {
              _consent = !_consent;
              _nudge = false;
            }),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Checkbox(
                value: _consent,
                side: BorderSide(color: _nudge && !_consent ? C.danger : C.ink2, width: 1.5),
                onChanged: (v) => setState(() {
                  _consent = v ?? false;
                  _nudge = false;
                }),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(top: S.s3),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text.rich(TextSpan(style: T.secondary.copyWith(color: consentColor), children: [
                      TextSpan(text: l.ageConsentPrefix),
                      TextSpan(text: l.terms, style: const TextStyle(color: C.primary, decoration: TextDecoration.underline), recognizer: link(settings?.termsUrl)),
                      TextSpan(text: l.and),
                      TextSpan(text: l.privacyPolicy, style: const TextStyle(color: C.primary, decoration: TextDecoration.underline), recognizer: link(settings?.privacyUrl)),
                      TextSpan(text: ' ${l.ageConsentSuffix}'),
                    ])),
                    if (_nudge && !_consent) ...[
                      const SizedBox(height: S.s1),
                      Text(l.consentNeeded, style: T.secondary.copyWith(color: C.danger)),
                    ],
                  ]),
                ),
              ),
            ]),
          ),
          const SizedBox(height: S.s5),
          Btn(_mode == TcMode.none ? l.sendOtp : l.continueLabel,
              kind: _truecaller ? BtnKind.secondary : BtnKind.primary,
              loading: _sending,
              onPressed: _valid && !_tcBusy ? _send : null),
          if (_mode != TcMode.none) ...[
            const SizedBox(height: S.s2),
            Text(l.numberCheckNote, style: T.secondary, textAlign: TextAlign.center),
          ],
          const SizedBox(height: S.s3),
          Row(children: [
            const Icon(PhosphorIconsRegular.lockSimple, size: 16, color: C.ink2),
            const SizedBox(width: S.s2),
            Expanded(child: Text(l.numberNeverShown, style: T.secondary)),
          ]),
        ]),
      ),
    );
  }
}

// ---------------------------------------------------------------- A-02b Number check by Truecaller (no Truecaller app)

/// Name typed during the Truecaller number check, so profile setup does not ask again.
String? signupName;

enum _Check { starting, code, failed }

class NumberCheckScreen extends ConsumerStatefulWidget {
  const NumberCheckScreen({super.key, required this.args});
  final OtpArgs args;
  @override
  ConsumerState<NumberCheckScreen> createState() => _NumberCheckState();
}

class _NumberCheckState extends ConsumerState<NumberCheckScreen> {
  final _name = TextEditingController();
  final _code = TextEditingController();
  StreamSubscription<TcEvent>? _sub;
  Timer? _timer;
  _Check _step = _Check.starting;
  int _seconds = 0;
  bool _busy = false;
  String? _nameError, _error;

  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void dispose() {
    unawaited(_sub?.cancel());
    _timer?.cancel();
    _name.dispose();
    _code.dispose();
    super.dispose();
  }

  void _start() {
    setState(() {
      _step = _Check.starting;
      _error = null;
      _busy = false;
    });
    unawaited(_sub?.cancel());
    _sub = TruecallerLogin.events.listen(_on);
    unawaited(TruecallerLogin.startNumberCheck(widget.args.number).then((ok) {
      if (!ok) _on(const TcFailed());
    }));
  }

  void _countdown(int seconds) {
    _timer?.cancel();
    _seconds = seconds;
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return t.cancel();
      setState(() => _seconds--);
      if (_seconds <= 0) {
        t.cancel();
      }
    });
  }

  void _on(TcEvent e) {
    if (!mounted) return;
    switch (e) {
      case TcCodeSent(:final seconds):
        setState(() => _step = _Check.code);
        _countdown(seconds);
      case TcCodeRead(:final code):
        setState(() => _code.text = code);
      case TcDone(:final accessToken):
        unawaited(_signIn(accessToken));
      case TcFailed():
        _timer?.cancel();
        setState(() {
          _step = _Check.failed;
          _busy = false;
        });
    }
  }

  bool _nameOk() {
    final ok = _nameRe.hasMatch(_name.text.trim());
    setState(() => _nameError = ok ? null : L.of(context).nameInvalid);
    return ok;
  }

  Future<void> _confirm() async {
    if (_busy || !_nameOk()) return;
    if (_code.text.length != 6) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final name = _name.text.trim();
    final ok = await TruecallerLogin.finishCode(name, _code.text);
    if (!ok) _on(const TcFailed());
    // Success arrives as TcDone.
  }

  Future<void> _signIn(String accessToken) async {
    final l = L.of(context);
    setState(() => _busy = true);
    try {
      final token = await ref.read(repoProvider).truecallerNumber(accessToken);
      final name = _name.text.trim();
      if (name.isNotEmpty) signupName = name;
      if (!mounted) return;
      await finishSignIn(context, ref, token, widget.args.next);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _step = _Check.failed;
        _error = e.code == 'ACCOUNT_BLOCKED' ? l.accountBlocked : (e.kind == ApiErrorKind.offline ? l.networkError : null);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final n = widget.args.number;
    final masked = '${n.substring(0, 2)}XXXXXX${n.substring(8)}';

    Widget badge(IconData icon, Color bg, Color fg) => Container(
          width: 72,
          height: 72,
          decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
          child: Icon(icon, size: 34, color: fg),
        );
    Widget nameField() => TextField(
          controller: _name,
          textCapitalization: TextCapitalization.words,
          maxLength: 40,
          onChanged: (_) => setState(() => _nameError = null),
          decoration: InputDecoration(labelText: l.yourName, counterText: '', errorText: _nameError),
        );

    final children = switch (_step) {
      _Check.starting => <Widget>[
          Text(l.checkingNumber, style: T.h1),
          const SizedBox(height: S.s1),
          Text('+91 $masked', style: T.body15.copyWith(color: C.ink2)),
          const SizedBox(height: S.s6),
          const LinearProgressIndicator(color: C.primary, backgroundColor: C.primarySoft),
        ],
      _Check.code => <Widget>[
          Text(l.otpTitle, style: T.h1),
          const SizedBox(height: S.s1),
          Text(l.codeBySms(masked), style: T.body15.copyWith(color: C.ink2)),
          const SizedBox(height: S.s5),
          TextField(
            controller: _code,
            autofocus: true,
            keyboardType: TextInputType.number,
            autofillHints: const [AutofillHints.oneTimeCode],
            maxLength: 6,
            textAlign: TextAlign.center,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            style: T.digits.copyWith(fontSize: 26, letterSpacing: 12),
            decoration: const InputDecoration(counterText: '', hintText: '······'),
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: S.s4),
          nameField(),
          const SizedBox(height: S.s3),
          Row(children: [
            Text(_seconds > 0 ? l.resendIn(_seconds) : '', style: T.secondary),
            const Spacer(),
            TextButton(onPressed: () => context.pop(), child: Text(l.changeNumber)),
          ]),
          const SizedBox(height: S.s3),
          Btn(l.verify, loading: _busy, onPressed: _code.text.length == 6 ? _confirm : null),
        ],
      _Check.failed => <Widget>[
          const SizedBox(height: S.s4),
          Center(child: badge(PhosphorIconsRegular.warningCircle, C.dangerSoft, C.danger)),
          const SizedBox(height: S.s5),
          Text(_error ?? l.numberCheckFailed, style: T.body15, textAlign: TextAlign.center),
          const SizedBox(height: S.s6),
          Btn(l.retry, onPressed: _start),
          const SizedBox(height: S.s2),
          Center(child: TextButton(onPressed: () => context.pop(), child: Text(l.changeNumber))),
        ],
    };

    return Scaffold(
      appBar: AppBar(),
      backgroundColor: C.surface,
      body: SafeArea(child: ListView(padding: const EdgeInsets.all(S.screen), children: children)),
    );
  }
}

class OtpArgs {
  OtpArgs(this.number, this.verificationId, this.next);
  final String number, verificationId;
  final String? next;
}

/// After the server accepts the Firebase token: profile setup for new
/// people, otherwise back to where they came from.
Future<void> finishSignIn(BuildContext context, WidgetRef ref, String idToken, String? next) async {
  final settings = await ref.read(settingsProvider.future).catchError((_) => ref.read(settingsProvider).requireValue);
  final needsProfile = await ref.read(sessionProvider.notifier).signIn(idToken, consentVersion: settings.privacyVersion);
  if (!context.mounted) return;
  if (needsProfile) {
    context.go(next == null ? '/profile-setup' : '/profile-setup?next=${Uri.encodeComponent(next)}');
  } else {
    context.go(next ?? '/home');
  }
}

// ---------------------------------------------------------------- A-03 Sign in — OTP

class OtpScreen extends ConsumerStatefulWidget {
  const OtpScreen({super.key, required this.args});
  final OtpArgs args;
  @override
  ConsumerState<OtpScreen> createState() => _OtpState();
}

class _OtpState extends ConsumerState<OtpScreen> {
  final _ctrl = TextEditingController();
  late String _verificationId = widget.args.verificationId;
  int _seconds = 30;
  int _wrong = 0;
  Timer? _timer;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _tick();
  }

  void _tick() {
    _timer?.cancel();
    _seconds = 30;
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_seconds <= 1) t.cancel();
      if (mounted) setState(() => _seconds--);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _verify() async {
    final l = L.of(context);
    if (_ctrl.text.length != 6 || _busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final token = await ref.read(phoneAuthProvider).confirm(_verificationId, _ctrl.text);
      if (!mounted) return;
      await finishSignIn(context, ref, token, widget.args.next);
    } on OtpException catch (e) {
      _wrong++;
      _ctrl.clear();
      setState(() => _error = _wrong >= 5
          ? l.tooManyAttempts
          : switch (e.error) {
              OtpError.wrongCode => l.wrongCode,
              OtpError.expired => l.codeExpired,
              OtpError.tooMany => l.tooManyAttempts,
              OtpError.network => l.networkError,
              _ => l.somethingWrong,
            });
      unawaited(HapticFeedback.mediumImpact());
    } on ApiException catch (e) {
      setState(() => _error = e.kind == ApiErrorKind.blocked || e.code == 'ACCOUNT_BLOCKED' ? l.accountBlocked : errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _resend() async {
    try {
      _verificationId = await ref.read(phoneAuthProvider).sendCode('+91${widget.args.number}');
      _tick();
    } catch (_) {
      if (mounted) setState(() => _error = L.of(context).tooManyAttempts);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final n = widget.args.number;
    final masked = '${n.substring(0, 2)}XXXXXX${n.substring(8)}';
    final locked = _wrong >= 5;
    return Scaffold(
      appBar: AppBar(),
      backgroundColor: C.surface,
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.all(S.screen), children: [
          Text(l.otpTitle, style: T.h1),
          const SizedBox(height: S.s1),
          Text(l.otpSentTo(masked), style: T.body15.copyWith(color: C.ink2)),
          const SizedBox(height: S.s5),
          TextField(
            controller: _ctrl,
            autofocus: true,
            enabled: !locked,
            keyboardType: TextInputType.number,
            autofillHints: const [AutofillHints.oneTimeCode],
            maxLength: 6,
            textAlign: TextAlign.center,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            style: T.digits.copyWith(fontSize: 26, letterSpacing: 12),
            decoration: InputDecoration(counterText: '', errorText: _error, hintText: '······'),
            onChanged: (v) {
              setState(() => _error = null);
              if (v.length == 6) unawaited(_verify());
            },
          ),
          const SizedBox(height: S.s3),
          Row(children: [
            _seconds > 0 ? Text(l.resendIn(_seconds), style: T.secondary) : TextButton(onPressed: locked ? null : _resend, child: Text(l.resendCode)),
            const Spacer(),
            TextButton(onPressed: () => context.pop(), child: Text(l.changeNumber)),
          ]),
          const SizedBox(height: S.s4),
          Btn(l.verify, loading: _busy, onPressed: _ctrl.text.length == 6 && !locked ? _verify : null),
        ]),
      ),
    );
  }
}

// ---------------------------------------------------------------- A-04 Profile setup

class ProfileSetupScreen extends ConsumerStatefulWidget {
  const ProfileSetupScreen({super.key, this.next, this.editing = false});
  final String? next;
  final bool editing;
  @override
  ConsumerState<ProfileSetupScreen> createState() => _ProfileSetupState();
}

final _nameRe = RegExp(r"^[\p{L}\p{M}][\p{L}\p{M} .']{1,39}$", unicode: true);

class _ProfileSetupState extends ConsumerState<ProfileSetupScreen> {
  late final _name = TextEditingController(text: ref.read(sessionProvider).me?.name ?? signupName ?? '');
  City? _city;
  bool _busy = false;
  String? _nameError, _error;

  @override
  void initState() {
    super.initState();
    _city = ref.read(sessionProvider).me?.city;
  }

  Future<void> _save() async {
    final l = L.of(context);
    final name = _name.text.trim();
    if (!_nameRe.hasMatch(name)) return setState(() => _nameError = l.nameInvalid);
    if (_city == null) return;
    setState(() => _busy = true);
    try {
      final me = await ref.read(repoProvider).updateMe(name: name, cityId: _city!.id, language: ref.read(sessionProvider).guestLanguage == 'hi' && !widget.editing ? 'hi' : null);
      ref.read(sessionProvider.notifier).setMe(me);
      if (!mounted) return;
      if (!widget.editing) await celebrate(context, level: Cheer.medium, title: l.cheerWelcome, body: l.cheerWelcomeBody);
      if (!mounted) return;
      widget.editing ? context.pop() : context.go(widget.next ?? '/home');
    } catch (e) {
      setState(() => _error = errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final hindi = ref.watch(hindiProvider);
    return Scaffold(
      appBar: AppBar(title: widget.editing ? Text(l.editProfile) : null, automaticallyImplyLeading: widget.editing),
      backgroundColor: C.surface,
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.all(S.screen), children: [
          if (!widget.editing) ...[Text(l.profileTitle, style: T.h1), const SizedBox(height: S.s5)],
          TextField(
            controller: _name,
            textCapitalization: TextCapitalization.words,
            maxLength: 40,
            onChanged: (_) => setState(() => _nameError = null),
            decoration: InputDecoration(labelText: l.yourName, helperText: l.nameHelp, errorText: _nameError, counterText: ''),
          ),
          const SizedBox(height: S.s4),
          Text(l.yourCity, style: T.label),
          const SizedBox(height: S.s1),
          CardBox(
            padding: const EdgeInsets.symmetric(horizontal: S.s3, vertical: S.s3),
            onTap: () async {
              final c = await context.push<City>('/choose-city?pick=1');
              if (c != null) setState(() => _city = c);
            },
            child: Row(children: [
              const Icon(PhosphorIconsRegular.mapPin, color: C.ink2),
              const SizedBox(width: S.s3),
              Expanded(child: Text(_city?.label(hindi) ?? l.chooseCity, style: _city == null ? T.body15.copyWith(color: C.ink2) : T.body15)),
              const Icon(PhosphorIconsRegular.caretRight, color: C.ink2, size: 18),
            ]),
          ),
          if (_error != null) ...[const SizedBox(height: S.s3), Text(_error!, style: T.secondary.copyWith(color: C.danger))],
          const SizedBox(height: S.s6),
          Btn(widget.editing ? l.save : l.continueLabel, loading: _busy, onPressed: _city == null || _name.text.trim().length < 2 ? null : _save),
        ]),
      ),
    );
  }
}

// ---------------------------------------------------------------- A-05 Choose city

class CityPickerScreen extends ConsumerStatefulWidget {
  const CityPickerScreen({super.key, this.pickOnly = false, this.guest = false});
  final bool pickOnly, guest;
  @override
  ConsumerState<CityPickerScreen> createState() => _CityPickerState();
}

class _CityPickerState extends ConsumerState<CityPickerScreen> {
  String _q = '';

  Future<void> _choose(City c) async {
    if (!c.isOpen) {
      await context.push('/coming-soon', extra: c);
      return;
    }
    if (widget.pickOnly) return context.pop(c);
    final session = ref.read(sessionProvider);
    if (session.signedIn) {
      try {
        final me = await ref.read(repoProvider).updateMe(cityId: c.id);
        ref.read(sessionProvider.notifier).setMe(me);
      } catch (e) {
        if (mounted) toast(context, errorText(L.of(context), e));
        return;
      }
    } else {
      ref.read(sessionProvider.notifier).setGuestCity(c.id);
    }
    if (!mounted) return;
    widget.guest ? context.go('/home') : context.pop();
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final hindi = ref.watch(hindiProvider);
    final cities = ref.watch(citiesProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.chooseCity)),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.all(S.screen),
          child: TextField(
            onChanged: (v) => setState(() => _q = v.trim().toLowerCase()),
            decoration: InputDecoration(hintText: l.searchCity, prefixIcon: const Icon(PhosphorIconsRegular.magnifyingGlass)),
          ),
        ),
        Expanded(
          child: cities.when(
            loading: () => const ListSkeleton(rows: 6),
            error: (e, _) => ErrorRetry(error: e, onRetry: () => ref.invalidate(citiesProvider)),
            data: (list) {
              final shown = list.where((c) => _q.isEmpty || c.name.toLowerCase().contains(_q) || (c.nameHi ?? '').contains(_q) || c.state.toLowerCase().contains(_q)).toList();
              return ListView.separated(
                itemCount: shown.length,
                separatorBuilder: (_, _) => const Divider(indent: S.screen),
                itemBuilder: (_, i) {
                  final c = shown[i];
                  return ListTile(
                    minTileHeight: 56,
                    contentPadding: const EdgeInsets.symmetric(horizontal: S.screen),
                    title: Text(c.label(hindi), style: T.strong.copyWith(color: c.isOpen ? C.ink : C.ink2)),
                    subtitle: Text(c.state, style: T.secondary),
                    trailing: c.isOpen ? const Icon(PhosphorIconsRegular.caretRight, size: 18, color: C.ink2) : Text(l.comingSoon, style: T.label.copyWith(color: C.warning)),
                    onTap: () => _choose(c),
                  );
                },
              );
            },
          ),
        ),
      ]),
    );
  }
}

// ---------------------------------------------------------------- A-06 Coming soon

class ComingSoonScreen extends ConsumerStatefulWidget {
  const ComingSoonScreen({super.key, required this.city});
  final City city;
  @override
  ConsumerState<ComingSoonScreen> createState() => _ComingSoonState();
}

class _ComingSoonState extends ConsumerState<ComingSoonScreen> {
  bool _busy = false, _done = false;

  Future<void> _notify() async {
    if (!ref.read(sessionProvider).signedIn) {
      await context.push('/login');
      if (!mounted || !ref.read(sessionProvider).signedIn) return;
    }
    setState(() => _busy = true);
    try {
      await ref.read(repoProvider).joinWaitlist(widget.city.id);
      setState(() => _done = true);
    } catch (e) {
      if (mounted) toast(context, errorText(L.of(context), e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final hindi = ref.watch(hindiProvider);
    return Scaffold(
      appBar: AppBar(),
      backgroundColor: C.surface,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(S.screen),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Icon(PhosphorIconsRegular.buildings, size: 44, color: C.primary),
            const SizedBox(height: S.s4),
            Text(l.comingSoonTitle(widget.city.label(hindi)), style: T.h1),
            const SizedBox(height: S.s2),
            Text(l.comingSoonBody, style: T.body15.copyWith(color: C.ink2)),
            const SizedBox(height: S.s6),
            if (_done)
              Row(children: [const Icon(PhosphorIconsFill.checkCircle, color: C.primary), const SizedBox(width: S.s2), Expanded(child: Text(l.waitlistDone, style: T.strong))])
            else
              Btn(l.notifyMe, loading: _busy, onPressed: _notify),
            const SizedBox(height: S.s2),
            Btn(l.chooseAnotherCity, kind: BtnKind.text, onPressed: () => context.pop()),
          ]),
        ),
      ),
    );
  }
}
