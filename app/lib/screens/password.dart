import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../core/api.dart';
import '../core/phone_auth.dart';
import '../core/truecaller.dart';
import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/icons.dart';
import '../theme/tokens.dart';
import '../widgets/celebrate.dart';
import '../widgets/common.dart';
import 'onboarding.dart';

// Phone + password sign-in (A-02 to A-04).
//   number -> known: password screen (with "Forgot password?")
//          -> new:   sign-up details + password -> OTP -> account
//   forgot / old account without a password: OTP -> new password screen
// The server checks everything again; the checks here only save a round trip.

// ---------------------------------------------------------------- what the OTP is for

sealed class AuthIntent {
  const AuthIntent(this.phone);
  final String phone;
}

class SignupIntent extends AuthIntent {
  const SignupIntent(super.phone, {required this.name, required this.password, this.cityId});
  final String name, password;
  final String? cityId;
}

class ResetIntent extends AuthIntent {
  const ResetIntent(super.phone, {this.firstTime = false});
  final bool firstTime;
}

/// Set just before the number check starts, used once, then cleared. Holds
/// the typed password in memory only for the minute the OTP takes.
AuthIntent? pendingAuth;

String maskPhone(String n) => '${n.substring(0, 2)}XXXXXX${n.substring(8)}';

/// Sends the number check (Truecaller's own check when available, else our
/// SMS OTP) and opens the code screen. Returns an error text, or null.
Future<String?> startNumberCheck(BuildContext context, WidgetRef ref, String number, String? next) async {
  final l = L.of(context);
  final settings = await ref.read(settingsProvider.future).catchError((_) => ref.read(settingsProvider).requireValue);
  final tc = settings.truecallerLogin ? await TruecallerLogin.mode() : TcMode.none;
  if (!context.mounted) return null;
  if (tc != TcMode.none) {
    unawaited(context.push('/verify-number', extra: OtpArgs(number, '', next)));
    return null;
  }
  try {
    final auth = ref.read(phoneAuthProvider);
    final id = await auth.sendCode('+91$number', onAutoToken: (token) {
      if (context.mounted) unawaited(finishSignIn(context, ref, token, next));
    });
    if (!context.mounted) return null;
    unawaited(context.push('/otp', extra: OtpArgs(number, id, next)));
    return null;
  } on OtpException catch (e) {
    return switch (e.error) {
      OtpError.invalidNumber => l.invalidMobile,
      OtpError.tooMany => l.tooManyAttempts,
      OtpError.network => l.networkError,
      _ => l.somethingWrong,
    };
  }
}

/// Server answers turned into words the person can act on, in their language.
String authErrorText(L l, Object e) {
  if (e is ApiException) {
    final left = RegExp(r'(\d) tr').firstMatch(e.message)?.group(1);
    return switch (e.code) {
      'BAD_LOGIN' => left == null ? l.pwBadLogin : '${l.pwBadLogin} ${l.pwTriesLeft(int.parse(left))}',
      'ACCOUNT_LOCKED' => l.pwLocked,
      'ACCOUNT_EXISTS' => l.pwAccountExists,
      'NO_ACCOUNT' => l.pwNoAccount,
      'PHONE_MISMATCH' => l.pwPhoneMismatch,
      'BAD_ID_TOKEN' => l.pwVerifyAgain,
      'WEAK_PASSWORD' => l.pwWeak,
      'WRONG_PASSWORD' => l.pwWrongCurrent,
      'SAME_PASSWORD' => l.pwSame,
      'ACCOUNT_BLOCKED' => l.accountBlocked,
      _ => errorText(l, e),
    };
  }
  return errorText(l, e);
}

// ---------------------------------------------------------------- password rules (same as the server)

class PwRules {
  static final _special = RegExp(r'[^\p{L}\p{M}\p{N}\s]', unicode: true);
  static bool length(String p) => p.length >= 8 && p.length <= 64;
  static bool special(String p) => _special.hasMatch(p);
  static bool notPhone(String p, String phone) => p.isEmpty || (!p.contains(phone) && !p.contains(phone.substring(4)));
}

class _Rule extends StatelessWidget {
  const _Rule(this.text, this.met);
  final String text;
  final bool met;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: S.s1),
        child: Row(children: [
          Icon(met ? PhosphorIconsFill.checkCircle : PhosphorIconsRegular.circle, size: 16, color: met ? C.success : C.ink2),
          const SizedBox(width: S.s2),
          Expanded(child: Text(text, style: T.secondary.copyWith(color: met ? C.ink : C.ink2))),
        ]),
      );
}

/// Password + confirm, with the rules ticking as the person types.
class NewPasswordFields extends StatefulWidget {
  const NewPasswordFields({super.key, required this.phone, required this.onChanged, this.label});
  /// The 10-digit number, for the "not your number" rule. Null when the
  /// phone does not know it (signed in: only the masked number is here).
  final String? phone;
  final String? label;
  final void Function(String? password) onChanged;
  @override
  State<NewPasswordFields> createState() => _NewPasswordFieldsState();
}

class _NewPasswordFieldsState extends State<NewPasswordFields> {
  final _pw = TextEditingController();
  final _again = TextEditingController();
  bool _show = false;

  @override
  void dispose() {
    _pw.dispose();
    _again.dispose();
    super.dispose();
  }

  void _changed() {
    setState(() {});
    final p = _pw.text;
    final ok = PwRules.length(p) && PwRules.special(p) && (widget.phone == null || PwRules.notPhone(p, widget.phone!));
    widget.onChanged(ok && p == _again.text ? p : null);
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final p = _pw.text;
    final mismatch = _again.text.isNotEmpty && _again.text != p;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      TextField(
        key: const Key('new-password'),
        controller: _pw,
        obscureText: !_show,
        enableSuggestions: false,
        autocorrect: false,
        maxLength: 64,
        autofillHints: const [AutofillHints.newPassword],
        onChanged: (_) => _changed(),
        decoration: InputDecoration(
          labelText: widget.label ?? l.pwCreateLabel,
          counterText: '',
          suffixIcon: IconButton(
            tooltip: _show ? l.pwHide : l.pwShow,
            icon: Icon(_show ? PhosphorIconsRegular.eyeSlash : PhosphorIconsRegular.eye),
            onPressed: () => setState(() => _show = !_show),
          ),
        ),
      ),
      const SizedBox(height: S.s2),
      _Rule(l.pwRuleLength, PwRules.length(p)),
      _Rule(l.pwRuleSpecial, PwRules.special(p)),
      if (widget.phone != null) _Rule(l.pwRuleNoPhone, p.isNotEmpty && PwRules.notPhone(p, widget.phone!)),
      const SizedBox(height: S.s4),
      TextField(
        key: const Key('new-password-again'),
        controller: _again,
        obscureText: !_show,
        enableSuggestions: false,
        autocorrect: false,
        maxLength: 64,
        onChanged: (_) => _changed(),
        decoration: InputDecoration(labelText: l.pwConfirmLabel, counterText: '', errorText: mismatch ? l.pwMismatch : null),
      ),
    ]);
  }
}

class _SafeNote extends StatelessWidget {
  const _SafeNote();
  @override
  Widget build(BuildContext context) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Icon(PhosphorIconsRegular.lockSimple, size: 16, color: C.ink2),
        const SizedBox(width: S.s2),
        Expanded(child: Text(L.of(context).pwSecurityNote, style: T.secondary)),
      ]);
}

// ---------------------------------------------------------------- A-02 Password (known number)

class PasswordArgs {
  const PasswordArgs(this.phone, this.next);
  final String phone;
  final String? next;
}

class PasswordScreen extends ConsumerStatefulWidget {
  const PasswordScreen({super.key, required this.args});
  final PasswordArgs args;
  @override
  ConsumerState<PasswordScreen> createState() => _PasswordState();
}

class _PasswordState extends ConsumerState<PasswordScreen> {
  final _pw = TextEditingController();
  bool _show = false, _busy = false, _sending = false;
  String? _error;

  @override
  void dispose() {
    _pw.dispose();
    super.dispose();
  }

  Future<void> _signIn() async {
    if (_pw.text.isEmpty || _busy) return;
    final l = L.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final settings = await ref.read(settingsProvider.future).catchError((_) => ref.read(settingsProvider).requireValue);
      final needsProfile = await ref.read(sessionProvider.notifier).passwordSignIn(widget.args.phone, _pw.text, consentVersion: settings.privacyVersion);
      TextInput.finishAutofillContext();
      if (!mounted) return;
      final next = widget.args.next;
      context.go(needsProfile ? (next == null ? '/profile-setup' : '/profile-setup?next=${Uri.encodeComponent(next)}') : next ?? '/home');
    } catch (e) {
      _pw.clear();
      unawaited(HapticFeedback.mediumImpact());
      setState(() => _error = authErrorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _forgot() async {
    setState(() {
      _sending = true;
      _error = null;
    });
    pendingAuth = ResetIntent(widget.args.phone);
    final err = await startNumberCheck(context, ref, widget.args.phone, widget.args.next);
    if (mounted) {
      setState(() {
        _sending = false;
        _error = err;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return Scaffold(
      appBar: AppBar(),
      backgroundColor: C.surface,
      body: SafeArea(
        child: AutofillGroup(
          child: ListView(padding: const EdgeInsets.all(S.screen), children: [
            Text(l.pwWelcomeBack, style: T.h1),
            const SizedBox(height: S.s1),
            Text(l.pwEnterFor(maskPhone(widget.args.phone)), style: T.body15.copyWith(color: C.ink2)),
            const SizedBox(height: S.s5),
            TextField(
              key: const Key('password'),
              controller: _pw,
              autofocus: true,
              obscureText: !_show,
              enableSuggestions: false,
              autocorrect: false,
              maxLength: 64,
              autofillHints: const [AutofillHints.password],
              textInputAction: TextInputAction.done,
              onSubmitted: (_) => _signIn(),
              onChanged: (_) => setState(() => _error = null),
              decoration: InputDecoration(
                labelText: l.pwLabel,
                counterText: '',
                errorText: _error,
                errorMaxLines: 3,
                suffixIcon: IconButton(
                  tooltip: _show ? l.pwHide : l.pwShow,
                  icon: Icon(_show ? PhosphorIconsRegular.eyeSlash : PhosphorIconsRegular.eye),
                  onPressed: () => setState(() => _show = !_show),
                ),
              ),
            ),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(onPressed: _sending || _busy ? null : _forgot, child: Text(l.pwForgot)),
            ),
            const SizedBox(height: S.s3),
            Btn(l.pwSignIn, loading: _busy, onPressed: _pw.text.isEmpty || _sending ? null : _signIn),
            const SizedBox(height: S.s2),
            Center(child: TextButton(onPressed: () => context.pop(), child: Text(l.changeNumber))),
            const SizedBox(height: S.s3),
            const _SafeNote(),
          ]),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- A-03 Sign up (new number)

class SignupScreen extends ConsumerStatefulWidget {
  const SignupScreen({super.key, required this.args});
  final PasswordArgs args;
  @override
  ConsumerState<SignupScreen> createState() => _SignupState();
}

final _nameRe = RegExp(r"^[\p{L}\p{M}][\p{L}\p{M} .']{1,39}$", unicode: true);

class _SignupState extends ConsumerState<SignupScreen> {
  final _name = TextEditingController();
  String? _password, _nameError, _error;
  bool _sending = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _continue() async {
    final l = L.of(context);
    final name = _name.text.trim();
    if (!_nameRe.hasMatch(name)) return setState(() => _nameError = l.nameInvalid);
    if (_password == null) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    pendingAuth = SignupIntent(widget.args.phone, name: name, password: _password!, cityId: ref.read(sessionProvider).guestCityId);
    signupName = name;
    final err = await startNumberCheck(context, ref, widget.args.phone, widget.args.next);
    if (mounted) {
      setState(() {
        _sending = false;
        _error = err;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final ready = _name.text.trim().length >= 2 && _password != null;
    return Scaffold(
      appBar: AppBar(),
      backgroundColor: C.surface,
      body: SafeArea(
        child: AutofillGroup(
          child: ListView(padding: const EdgeInsets.all(S.screen), children: [
            Text(l.signupTitle, style: T.h1),
            const SizedBox(height: S.s1),
            Text(l.signupSub(maskPhone(widget.args.phone)), style: T.body15.copyWith(color: C.ink2)),
            const SizedBox(height: S.s5),
            TextField(
              key: const Key('signup-name'),
              controller: _name,
              autofocus: true,
              textCapitalization: TextCapitalization.words,
              maxLength: 40,
              autofillHints: const [AutofillHints.name],
              onChanged: (_) => setState(() => _nameError = null),
              decoration: InputDecoration(labelText: l.yourName, helperText: l.nameHelp, errorText: _nameError, counterText: ''),
            ),
            const SizedBox(height: S.s4),
            NewPasswordFields(phone: widget.args.phone, onChanged: (p) => setState(() => _password = p)),
            if (_error != null) ...[const SizedBox(height: S.s3), Text(_error!, style: T.secondary.copyWith(color: C.danger))],
            const SizedBox(height: S.s5),
            Btn(l.sendOtp, loading: _sending, onPressed: ready ? _continue : null),
            const SizedBox(height: S.s2),
            Text(l.signupOtpNote, style: T.secondary, textAlign: TextAlign.center),
            const SizedBox(height: S.s4),
            const _SafeNote(),
          ]),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- A-04 New password (after OTP)

class NewPasswordArgs {
  const NewPasswordArgs(this.phone, this.phoneToken, this.next, {this.firstTime = false});
  final String phone, phoneToken;
  final String? next;
  final bool firstTime;
}

class NewPasswordScreen extends ConsumerStatefulWidget {
  const NewPasswordScreen({super.key, required this.args});
  final NewPasswordArgs args;
  @override
  ConsumerState<NewPasswordScreen> createState() => _NewPasswordState();
}

class _NewPasswordState extends ConsumerState<NewPasswordScreen> {
  String? _password, _error;
  bool _busy = false, _expired = false;

  Future<void> _save() async {
    if (_password == null || _busy) return;
    final l = L.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final needsProfile = await ref.read(sessionProvider.notifier).resetPassword(widget.args.phone, widget.args.phoneToken, _password!);
      TextInput.finishAutofillContext();
      if (!mounted) return;
      toast(context, l.pwSaved);
      final next = widget.args.next;
      context.go(needsProfile ? (next == null ? '/profile-setup' : '/profile-setup?next=${Uri.encodeComponent(next)}') : next ?? '/home');
    } catch (e) {
      setState(() {
        _error = authErrorText(l, e);
        _expired = e is ApiException && e.code == 'BAD_ID_TOKEN';
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final first = widget.args.firstTime;
    return Scaffold(
      appBar: AppBar(),
      backgroundColor: C.surface,
      body: SafeArea(
        child: AutofillGroup(
          child: ListView(padding: const EdgeInsets.all(S.screen), children: [
            Text(first ? l.firstPwTitle : l.newPwTitle, style: T.h1),
            const SizedBox(height: S.s1),
            Text(l.newPwSub, style: T.body15.copyWith(color: C.ink2)),
            const SizedBox(height: S.s5),
            NewPasswordFields(phone: widget.args.phone, label: l.changePwNew, onChanged: (p) => setState(() => _password = p)),
            if (_error != null) ...[const SizedBox(height: S.s3), Text(_error!, style: T.secondary.copyWith(color: C.danger))],
            const SizedBox(height: S.s5),
            if (_expired)
              Btn(l.pwStartAgain, onPressed: () => context.go('/login'))
            else
              Btn(l.newPwSave, loading: _busy, onPressed: _password == null ? null : _save),
            const SizedBox(height: S.s4),
            const _SafeNote(),
          ]),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- Change password (signed in)

class ChangePasswordScreen extends ConsumerStatefulWidget {
  const ChangePasswordScreen({super.key});
  @override
  ConsumerState<ChangePasswordScreen> createState() => _ChangePasswordState();
}

class _ChangePasswordState extends ConsumerState<ChangePasswordScreen> {
  final _current = TextEditingController();
  String? _password, _error;
  bool _busy = false, _show = false;

  @override
  void dispose() {
    _current.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_password == null || _current.text.isEmpty || _busy) return;
    final l = L.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(repoProvider).changePassword(_current.text, _password!);
      TextInput.finishAutofillContext();
      if (!mounted) return;
      toast(context, l.changePwDone);
      context.pop();
    } catch (e) {
      setState(() => _error = authErrorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.changePwTitle)),
      backgroundColor: C.surface,
      body: SafeArea(
        child: AutofillGroup(
          child: ListView(padding: const EdgeInsets.all(S.screen), children: [
            TextField(
              key: const Key('current-password'),
              controller: _current,
              obscureText: !_show,
              enableSuggestions: false,
              autocorrect: false,
              maxLength: 64,
              autofillHints: const [AutofillHints.password],
              onChanged: (_) => setState(() => _error = null),
              decoration: InputDecoration(
                labelText: l.changePwCurrent,
                counterText: '',
                suffixIcon: IconButton(
                  tooltip: _show ? l.pwHide : l.pwShow,
                  icon: Icon(_show ? PhosphorIconsRegular.eyeSlash : PhosphorIconsRegular.eye),
                  onPressed: () => setState(() => _show = !_show),
                ),
              ),
            ),
            const SizedBox(height: S.s4),
            NewPasswordFields(phone: null, label: l.changePwNew, onChanged: (p) => setState(() => _password = p)),
            if (_error != null) ...[const SizedBox(height: S.s3), Text(_error!, style: T.secondary.copyWith(color: C.danger))],
            const SizedBox(height: S.s5),
            Btn(l.save, loading: _busy, onPressed: _password == null || _current.text.isEmpty ? null : _save),
            const SizedBox(height: S.s3),
            Text(l.changePwNote, style: T.secondary),
          ]),
        ),
      ),
    );
  }
}

/// After the number is proved (OTP or Truecaller): finish what it was for.
Future<void> finishNumberCheck(BuildContext context, WidgetRef ref, String phoneToken, String? next) async {
  final intent = pendingAuth;
  final l = L.of(context);
  switch (intent) {
    case SignupIntent():
      final settings = await ref.read(settingsProvider.future).catchError((_) => ref.read(settingsProvider).requireValue);
      final needsProfile = await ref.read(sessionProvider.notifier).signUp(
            phone: intent.phone,
            phoneToken: phoneToken,
            name: intent.name,
            password: intent.password,
            cityId: intent.cityId,
            consentVersion: settings.privacyVersion,
          );
      pendingAuth = null;
      TextInput.finishAutofillContext();
      if (!context.mounted) return;
      if (needsProfile) {
        context.go(next == null ? '/profile-setup' : '/profile-setup?next=${Uri.encodeComponent(next)}');
        return;
      }
      await celebrate(context, level: Cheer.medium, title: l.cheerWelcome, body: l.cheerWelcomeBody);
      if (context.mounted) context.go(next ?? '/home');
    case ResetIntent():
      pendingAuth = null;
      context.pushReplacement('/new-password', extra: NewPasswordArgs(intent.phone, phoneToken, next, firstTime: intent.firstTime));
    case null:
      context.go('/login');
  }
}
