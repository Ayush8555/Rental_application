import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/format.dart';
import '../data/models.dart';
import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/icons.dart';
import '../theme/tokens.dart';
import '../widgets/celebrate.dart';
import '../widgets/common.dart';
import 'rentals.dart';

// Rent between two people: the agreement the renter accepts, paying the
// lister directly (UPI or cash), the lister marking it received, and the two
// PDFs (agreement, receipt). Quickett never holds this money.

String _lang(BuildContext c) => Localizations.localeOf(c).languageCode;
String _day(BuildContext c, String ymd) => DateFormat('d MMM', _lang(c)).format(DateTime.parse(ymd));
String _kindLabel(L l, String kind) => kind == 'RENT' ? l.payRent : l.payDeposit;
String _methodLabel(L l, String? m) => m == 'CASH' ? l.methodCash : l.methodUpi;

// ---------------------------------------------------------------- agreement (renter, before confirming)

/// Shows the agreement and confirms the booking once the renter ticks the box.
Future<bool> showAgreeSheet(BuildContext context, WidgetRef ref, RentalInfo r) async {
  final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, useSafeArea: true, builder: (_) => _AgreeSheet(r));
  return ok == true;
}

class _AgreeSheet extends ConsumerStatefulWidget {
  const _AgreeSheet(this.r);
  final RentalInfo r;
  @override
  ConsumerState<_AgreeSheet> createState() => _AgreeSheetState();
}

class _AgreeSheetState extends ConsumerState<_AgreeSheet> {
  late final Future<Json> _doc = ref.read(repoProvider).rentalAgreement(widget.r.id);
  bool _agree = false, _busy = false;
  String? _error;

  Future<void> _confirm(String version) async {
    final l = L.of(context);
    if (!_agree) return setState(() => _error = l.agrNeedTick);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(repoProvider).rentalAction(widget.r.id, 'confirm', {'agree': true, 'agreementVersion': version});
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() => _error = errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.92,
      maxChildSize: 0.96,
      builder: (context, scroll) => FutureBuilder<Json>(
        future: _doc,
        builder: (context, snap) {
          if (snap.hasError) return Padding(padding: const EdgeInsets.all(S.screen), child: ErrorRetry(error: snap.error!, onRetry: () => Navigator.pop(context)));
          if (!snap.hasData) return const Center(child: CircularProgressIndicator());
          final d = snap.data!;
          final terms = (d['terms'] as List).cast<Json>();
          final lister = d['lister'] as Json, renter = d['renter'] as Json;
          return Column(children: [
            Expanded(
              child: ListView(controller: scroll, padding: const EdgeInsets.fromLTRB(S.screen, 0, S.screen, S.s4), children: [
                Text(l.agrTitle, style: T.h2),
                const SizedBox(height: S.s1),
                Text(l.agrIntro(widget.r.otherName), style: T.secondary),
                const SizedBox(height: S.s4),
                CardBox(
                  child: Column(children: [
                    _Line(l.agrItem, d['item'] as String),
                    _Line(l.agrDates, '${d['startDate']} – ${d['endDate']} · ${l.rentDays(d['days'] as int)}'),
                    _Line(l.agrRent, rupees(d['rentPaise'] as int), strong: true),
                    _Line(l.payDeposit, rupees(d['depositPaise'] as int)),
                    const Divider(height: S.s5),
                    _Line(l.agrLister, lister['name'] as String),
                    _Line(l.agrRenter, renter['name'] as String),
                    _Line(l.agrRef, d['bookingRef'] as String),
                  ]),
                ),
                const SizedBox(height: S.s4),
                Text(l.agrTerms, style: T.h3),
                const SizedBox(height: S.s2),
                for (final (i, t) in terms.indexed)
                  Padding(
                    padding: const EdgeInsets.only(bottom: S.s3),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      SizedBox(width: 22, child: Text('${i + 1}.', style: T.strong.copyWith(color: C.primary))),
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(t['title'] as String, style: T.strong),
                          Text(t['body'] as String, style: T.secondary.copyWith(color: C.ink)),
                        ]),
                      ),
                    ]),
                  ),
                Text(l.agrVersion(d['version'] as String), style: T.label),
              ]),
            ),
            Container(
              padding: EdgeInsets.fromLTRB(S.screen, S.s2, S.screen, S.s3 + MediaQuery.paddingOf(context).bottom),
              decoration: const BoxDecoration(color: C.surface, border: Border(top: BorderSide(color: C.line))),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                InkWell(
                  onTap: () => setState(() {
                    _agree = !_agree;
                    _error = null;
                  }),
                  borderRadius: BorderRadius.circular(R.input),
                  child: Row(children: [
                    Checkbox(
                      value: _agree,
                      onChanged: (v) => setState(() {
                        _agree = v ?? false;
                        _error = null;
                      }),
                    ),
                    Expanded(child: Text(l.agrCheck, style: T.body15)),
                  ]),
                ),
                if (_error != null) Padding(padding: const EdgeInsets.only(bottom: S.s2), child: Text(_error!, style: T.secondary.copyWith(color: C.danger))),
                Btn(l.agrConfirm, loading: _busy, icon: PhosphorIconsRegular.handshake, onPressed: () => _confirm(d['version'] as String)),
              ]),
            ),
          ]);
        },
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line(this.k, this.v, {this.strong = false});
  final String k, v;
  final bool strong;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(width: 112, child: Text(k, style: T.secondary)),
          Expanded(child: Text(v, style: strong ? T.strong.copyWith(color: C.primary) : T.strong)),
        ]),
      );
}

// ---------------------------------------------------------------- money block on the rental card

/// Rent and deposit lines with who did what, the actions for this person and
/// the two documents. Shown once the booking is confirmed.
class RentalMoney extends ConsumerStatefulWidget {
  const RentalMoney(this.r, {super.key, required this.onChanged});
  final RentalInfo r;
  final VoidCallback onChanged;
  @override
  ConsumerState<RentalMoney> createState() => _RentalMoneyState();
}

class _RentalMoneyState extends ConsumerState<RentalMoney> {
  String? _busy;

  Future<void> _run(String key, Future<void> Function() fn, {String? done}) async {
    final l = L.of(context);
    setState(() => _busy = key);
    try {
      await fn();
      if (mounted && done != null) toast(context, done);
      widget.onChanged();
    } catch (e) {
      if (mounted) toast(context, errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _markReceived(RentPay p) async {
    final l = L.of(context);
    final r = widget.r;
    final method = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(S.screen, 0, S.screen, S.screen),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(l.payHowPaid(r.otherName, rupees(p.amountPaise)), style: T.h3),
            const SizedBox(height: S.s1),
            Text(l.payMarkHint, style: T.secondary),
            const SizedBox(height: S.s4),
            Btn(l.payGotCash, icon: PhosphorIconsRegular.money, onPressed: () => Navigator.pop(ctx, 'CASH')),
            const SizedBox(height: S.s2),
            Btn(l.payGotUpi, kind: BtnKind.secondary, icon: PhosphorIconsRegular.deviceMobile, onPressed: () => Navigator.pop(ctx, 'UPI')),
          ]),
        ),
      ),
    );
    if (method == null || !mounted) return;
    await _run('${p.kind}-got', () => ref.read(repoProvider).markReceived(r.id, p.kind.toLowerCase(), method), done: p.kind == 'RENT' ? l.payReceiptMade : l.payMarked);
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final r = widget.r;
    if (r.payments.isEmpty && r.can['agreement'] != true) return const SizedBox.shrink();
    final owner = r.isOwner;
    return Container(
      margin: const EdgeInsets.only(top: S.s3),
      padding: const EdgeInsets.all(S.s3),
      decoration: BoxDecoration(color: C.background, borderRadius: BorderRadius.circular(R.input)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text(l.payTitleBlock, style: T.label.copyWith(color: C.ink, fontWeight: FontWeight.w700, letterSpacing: 0.3))),
          Text(r.bookingRef, style: T.label.copyWith(fontFeatures: const [FontFeature.tabularFigures()])),
        ]),
        for (final p in r.payments) _PayLine(p, r: r, busy: _busy, onGot: () => _run('${p.kind}-got', () => ref.read(repoProvider).markReceived(r.id, p.kind.toLowerCase(), 'UPI'), done: p.kind == 'RENT' ? l.payReceiptMade : l.payMarked), onNotGot: () => _run('${p.kind}-not', () => ref.read(repoProvider).notReceived(r.id, p.kind.toLowerCase())), onMark: () => _markReceived(p)),
        if (!owner && r.can['pay'] == true) ...[
          const SizedBox(height: S.s3),
          Btn(l.payNow(r.otherName), icon: PhosphorIconsRegular.currencyInr, onPressed: () => showPaySheet(context, ref, r).then((ok) => ok ? widget.onChanged() : null)),
        ] else if (!owner && r.status == 'CONFIRMED' && r.payments.any((p) => p.status == 'DUE')) ...[
          const SizedBox(height: S.s2),
          Text(l.payFromDay(_day(context, r.payOpensOn)), style: T.label),
        ],
        // Bookings made before agreements existed have none; they still get a receipt.
        if (r.can['agreement'] == true || r.payments.any((p) => p.kind == 'RENT')) ...[
          const SizedBox(height: S.s3),
          Row(children: [
            if (r.can['agreement'] == true) Expanded(child: _DocChip(r: r, doc: 'agreement', ready: true)),
            if (r.can['agreement'] == true && r.payments.any((p) => p.kind == 'RENT')) const SizedBox(width: S.s2),
            if (r.payments.any((p) => p.kind == 'RENT')) Expanded(child: _DocChip(r: r, doc: 'receipt', ready: r.can['receipt'] == true)),
          ]),
        ],
      ]),
    );
  }
}

class _PayLine extends StatelessWidget {
  const _PayLine(this.p, {required this.r, required this.busy, required this.onGot, required this.onNotGot, required this.onMark});
  final RentPay p;
  final RentalInfo r;
  final String? busy;
  final VoidCallback onGot, onNotGot, onMark;

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final owner = r.isOwner;
    final name = r.otherName;
    final (text, icon, color) = switch (p.status) {
      'RECEIVED' => (owner ? l.payStReceived(_methodLabel(l, p.method)) : l.payStGotIt(name, _methodLabel(l, p.method)), PhosphorIconsFill.checkCircle, C.success),
      'CLAIMED' => (
          owner ? (p.utrLast4 != null ? l.payStClaimedRef(name, p.utrLast4!) : l.payStClaimed(name)) : l.payStWaiting(name),
          PhosphorIconsRegular.hourglassMedium,
          C.warning,
        ),
      'NOT_RECEIVED' => (owner ? l.payStNotYou : l.payStNotThem(name), PhosphorIconsRegular.warningCircle, C.danger),
      _ => (l.payStDue, PhosphorIconsRegular.circleDashed, C.ink2),
    };
    final canMark = owner && r.can['markPaid'] == true;
    return Padding(
      padding: const EdgeInsets.only(top: S.s2),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Text(_kindLabel(l, p.kind), style: T.strong.copyWith(fontSize: 14)),
          const Spacer(),
          Text(rupees(p.amountPaise), style: T.strong.copyWith(fontSize: 14, fontFeatures: const [FontFeature.tabularFigures()])),
        ]),
        Row(children: [
          Icon(icon, size: 14, color: color),
          const SizedBox(width: S.s1),
          Expanded(child: Text(text, style: T.label.copyWith(color: color == C.ink2 ? C.ink2 : color))),
        ]),
        if (canMark && p.status == 'CLAIMED')
          Padding(
            padding: const EdgeInsets.only(top: S.s2),
            child: Row(children: [
              Expanded(child: Btn(l.payGotIt, dense: true, icon: PhosphorIconsRegular.check, loading: busy == '${p.kind}-got', onPressed: busy == null ? onGot : null)),
              const SizedBox(width: S.s2),
              Expanded(child: Btn(l.payNotGot, dense: true, kind: BtnKind.secondary, loading: busy == '${p.kind}-not', onPressed: busy == null ? onNotGot : null)),
            ]),
          )
        else if (canMark && (p.status == 'DUE' || p.status == 'NOT_RECEIVED'))
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              style: TextButton.styleFrom(padding: EdgeInsets.zero, visualDensity: VisualDensity.compact),
              onPressed: busy == null ? onMark : null,
              icon: busy == '${p.kind}-got' ? const SizedBox.square(dimension: 14, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(PhosphorIconsRegular.checkSquare, size: 18),
              label: Text(l.payMarkReceived),
            ),
          ),
      ]),
    );
  }
}

// ---------------------------------------------------------------- documents

class _DocChip extends ConsumerStatefulWidget {
  const _DocChip({required this.r, required this.doc, required this.ready});
  final RentalInfo r;
  final String doc;
  final bool ready;
  @override
  ConsumerState<_DocChip> createState() => _DocChipState();
}

class _DocChipState extends ConsumerState<_DocChip> {
  bool _busy = false;

  Future<void> _open() async {
    final l = L.of(context);
    if (!widget.ready) {
      return toast(context, widget.doc == 'receipt' ? (widget.r.isOwner ? l.docReceiptWaitOwner : l.docReceiptWait(widget.r.otherName)) : l.docAgreementWait);
    }
    final action = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(S.screen, 0, S.screen, S.screen),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(widget.doc == 'receipt' ? l.docReceipt : l.docAgreement, style: T.h3),
            const SizedBox(height: 2),
            Text(widget.doc == 'receipt' ? l.docReceiptAbout(widget.r.receiptNo ?? '') : l.docAgreementAbout(widget.r.bookingRef), style: T.secondary),
            const SizedBox(height: S.s4),
            Btn(l.docShare, icon: PhosphorIconsRegular.whatsappLogo, onPressed: () => Navigator.pop(ctx, 'share')),
            const SizedBox(height: S.s2),
            Btn(l.docOpen, kind: BtnKind.secondary, icon: PhosphorIconsRegular.filePdf, onPressed: () => Navigator.pop(ctx, 'open')),
          ]),
        ),
      ),
    );
    if (action == null || !mounted) return;
    setState(() => _busy = true);
    try {
      final repo = ref.read(repoProvider);
      final link = await repo.docLink(widget.r.id, widget.doc);
      final url = link['url'] as String;
      if (action == 'open') {
        final ok = await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
        if (!ok && mounted) toast(context, l.docCantOpen);
      } else {
        // The file itself, so it stays readable in WhatsApp after the link expires.
        final bytes = await repo.download(url);
        final name = link['fileName'] as String;
        await SharePlus.instance.share(ShareParams(files: [XFile.fromData(bytes, mimeType: 'application/pdf', name: name)], fileNameOverrides: [name], text: widget.doc == 'receipt' ? l.docShareTextReceipt : l.docShareTextAgreement));
      }
    } catch (e) {
      if (mounted) toast(context, errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final ready = widget.ready;
    return InkWell(
      onTap: _busy ? null : _open,
      borderRadius: BorderRadius.circular(R.chip),
      child: Ink(
        padding: const EdgeInsets.symmetric(horizontal: S.s2 + 2, vertical: S.s2 + 2),
        decoration: BoxDecoration(color: ready ? C.surface : C.background, borderRadius: BorderRadius.circular(R.chip), border: Border.all(color: ready ? C.accentLine : C.line)),
        child: Row(children: [
          _busy
              ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2))
              : Icon(widget.doc == 'receipt' ? PhosphorIconsRegular.receipt : PhosphorIconsRegular.scroll, size: 18, color: ready ? C.primary : C.disabledText),
          const SizedBox(width: S.s2),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(widget.doc == 'receipt' ? l.docReceipt : l.docAgreement, style: T.label.copyWith(color: ready ? C.ink : C.disabledText, fontWeight: FontWeight.w600), overflow: TextOverflow.ellipsis),
              Text(ready ? l.docPdf : l.docNotYet, style: T.label.copyWith(fontSize: 11, color: ready ? C.ink2 : C.disabledText)),
            ]),
          ),
        ]),
      ),
    );
  }
}

// ---------------------------------------------------------------- pay sheet (renter)

Future<bool> showPaySheet(BuildContext context, WidgetRef ref, RentalInfo r) async {
  final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, useSafeArea: true, builder: (_) => _PaySheet(r));
  return ok == true;
}

class _PaySheet extends ConsumerStatefulWidget {
  const _PaySheet(this.r);
  final RentalInfo r;
  @override
  ConsumerState<_PaySheet> createState() => _PaySheetState();
}

class _PaySheetState extends ConsumerState<_PaySheet> {
  late Future<Json> _info = ref.read(repoProvider).rentalPay(widget.r.id);
  String? _kind; // the line being paid
  String? _qrFor;
  final _utr = TextEditingController();
  bool _busy = false, _changed = false;
  String? _error;

  @override
  void dispose() {
    _utr.dispose();
    super.dispose();
  }

  Future<void> _paid(String kind) async {
    final l = L.of(context);
    final utr = _utr.text.trim();
    if (utr.isNotEmpty && !RegExp(r'^\d{12}$').hasMatch(utr)) return setState(() => _error = l.utrInvalid);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(repoProvider).claimPaid(widget.r.id, kind.toLowerCase(), utr: utr);
      _changed = true;
      if (!mounted) return;
      _utr.clear();
      setState(() {
        _kind = null;
        _qrFor = null;
        _info = ref.read(repoProvider).rentalPay(widget.r.id);
      });
      unawaited(celebrate(context, level: Cheer.calm, title: l.payClaimSentTitle, body: l.payClaimSent(widget.r.otherName)));
    } catch (e) {
      if (mounted) setState(() => _error = errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final name = widget.r.otherName;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) Navigator.pop(context, _changed);
      },
      child: Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
        child: FutureBuilder<Json>(
          future: _info,
          builder: (context, snap) {
            if (snap.hasError) return Padding(padding: const EdgeInsets.all(S.screen), child: ErrorRetry(error: snap.error!, onRetry: () => setState(() => _info = ref.read(repoProvider).rentalPay(widget.r.id))));
            if (!snap.hasData) return const SizedBox(height: 280, child: Center(child: CircularProgressIndicator()));
            final d = snap.data!;
            final upi = d['upi'] as Json?;
            final lines = (d['lines'] as List).cast<Json>();
            final open = d['open'] == true;
            return SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(S.screen, 0, S.screen, S.screen),
              child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(l.paySheetTitle(name), style: T.h2),
                const SizedBox(height: S.s1),
                Text(l.payDirect(name), style: T.secondary),
                const SizedBox(height: S.s4),
                if (!open)
                  _Note(PhosphorIconsRegular.calendarBlank, l.payFromDay(_day(context, d['opensOn'] as String)))
                else if (upi == null)
                  _Note(PhosphorIconsRegular.info, l.payNoUpi(name))
                else
                  CardBox(
                    padding: const EdgeInsets.symmetric(horizontal: S.s4, vertical: S.s3),
                    child: Row(children: [
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(upi['name'] as String, style: T.strong),
                          Text(upi['id'] as String, style: T.secondary),
                        ]),
                      ),
                      IconButton(
                        tooltip: l.payCopyUpi,
                        icon: const Icon(PhosphorIconsRegular.copy, size: 20, color: C.primary),
                        onPressed: () async {
                          await Clipboard.setData(ClipboardData(text: upi['id'] as String));
                          if (context.mounted) toast(context, l.payUpiCopied);
                        },
                      ),
                    ]),
                  ),
                const SizedBox(height: S.s3),
                for (final line in lines) _payRow(context, l, line, open && upi != null),
                if (_error != null) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(_error!, style: T.secondary.copyWith(color: C.danger))),
                const SizedBox(height: S.s4),
                _Note(PhosphorIconsRegular.money, l.payCashInfo(name)),
              ]),
            );
          },
        ),
      ),
    );
  }

  Widget _payRow(BuildContext context, L l, Json line, bool canUpi) {
    final kind = line['kind'] as String;
    final amount = line['amountPaise'] as int;
    final status = line['status'] as String;
    final link = line['upiLink'] as String?;
    final payable = status == 'DUE' || status == 'NOT_RECEIVED';
    final active = _kind == kind;
    return Container(
      margin: const EdgeInsets.only(bottom: S.s3),
      padding: const EdgeInsets.all(S.s3),
      decoration: BoxDecoration(color: active ? C.primarySoft : C.surface, borderRadius: BorderRadius.circular(R.card), border: Border.all(color: active ? C.accentLine : C.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text(_kindLabel(l, kind), style: T.strong)),
          Text(rupees(amount), style: T.priceLarge.copyWith(fontSize: 18)),
        ]),
        if (!payable)
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Text(status == 'RECEIVED' ? l.payStGotIt(widget.r.otherName, _methodLabel(l, line['method'] as String?)) : l.payStWaiting(widget.r.otherName), style: T.label.copyWith(color: status == 'RECEIVED' ? C.success : C.warning)),
          )
        else if (status == 'NOT_RECEIVED')
          Padding(padding: const EdgeInsets.only(top: 2), child: Text(l.payStNotThem(widget.r.otherName), style: T.label.copyWith(color: C.danger))),
        if (payable && canUpi && link != null) ...[
          const SizedBox(height: S.s3),
          if (!active)
            Btn(l.payByUpi(rupees(amount)), icon: PhosphorIconsRegular.deviceMobile, onPressed: () async {
              setState(() {
                _kind = kind;
                _error = null;
              });
              final ok = await launchUrl(Uri.parse(link), mode: LaunchMode.externalApplication);
              if (!ok && mounted) setState(() => _qrFor = kind);
            })
          else ...[
            if (_qrFor == kind)
              Center(
                child: Container(
                  margin: const EdgeInsets.only(bottom: S.s3),
                  padding: const EdgeInsets.all(S.s3),
                  decoration: BoxDecoration(color: C.surface, borderRadius: BorderRadius.circular(R.card), border: Border.all(color: C.line)),
                  child: QrImageView(data: link, size: 180, eyeStyle: const QrEyeStyle(color: C.ink, eyeShape: QrEyeShape.square), dataModuleStyle: const QrDataModuleStyle(color: C.ink)),
                ),
              ),
            Text(l.payAfter, style: T.secondary.copyWith(color: C.ink)),
            const SizedBox(height: S.s2),
            TextField(
              controller: _utr,
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(12)],
              decoration: InputDecoration(labelText: l.payUtrOptional, helperText: l.payUtrHelp),
            ),
            const SizedBox(height: S.s3),
            Btn(l.payIPaid(rupees(amount)), loading: _busy, icon: PhosphorIconsRegular.check, onPressed: () => _paid(kind)),
            Row(children: [
              TextButton(onPressed: () => launchUrl(Uri.parse(link), mode: LaunchMode.externalApplication), child: Text(l.payOpenAgain)),
              const Spacer(),
              TextButton(onPressed: () => setState(() => _qrFor = _qrFor == kind ? null : kind), child: Text(_qrFor == kind ? l.payHideQr : l.payShowQr)),
            ]),
          ],
        ],
      ]),
    );
  }
}

class _Note extends StatelessWidget {
  const _Note(this.icon, this.text);
  final IconData icon;
  final String text;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(S.s3),
        decoration: BoxDecoration(color: C.background, borderRadius: BorderRadius.circular(R.input)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, size: 18, color: C.ink2),
          const SizedBox(width: S.s2),
          Expanded(child: Text(text, style: T.secondary.copyWith(color: C.ink))),
        ]),
      );
}

// ---------------------------------------------------------------- payout UPI (lister)

final payoutProvider = FutureProvider.autoDispose<Json>((ref) => ref.watch(repoProvider).payout());

class PayoutScreen extends ConsumerStatefulWidget {
  const PayoutScreen({super.key});
  @override
  ConsumerState<PayoutScreen> createState() => _PayoutScreenState();
}

class _PayoutScreenState extends ConsumerState<PayoutScreen> {
  final _upi = TextEditingController();
  final _name = TextEditingController();
  bool _filled = false, _busy = false;
  String? _error;

  @override
  void dispose() {
    _upi.dispose();
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final l = L.of(context);
    final upi = _upi.text.trim().toLowerCase();
    if (!RegExp(r'^[a-z0-9][a-z0-9._-]{1,48}@[a-z][a-z0-9]{1,30}$').hasMatch(upi)) return setState(() => _error = l.payoutBadUpi);
    if (_name.text.trim().length < 2) return setState(() => _error = l.payoutNameNeeded);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(repoProvider).savePayout(upi, _name.text.trim());
      ref.invalidate(payoutProvider);
      if (mounted) toast(context, l.payoutSaved);
    } catch (e) {
      if (mounted) setState(() => _error = errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _remove() async {
    final l = L.of(context);
    try {
      await ref.read(repoProvider).removePayout();
      _upi.clear();
      _name.clear();
      ref.invalidate(payoutProvider);
      if (mounted) toast(context, l.payoutRemoved);
    } catch (e) {
      if (mounted) toast(context, errorText(l, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final p = ref.watch(payoutProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.payoutTitle)),
      body: p.when(
        loading: () => const ListSkeleton(rows: 3),
        error: (e, _) => ErrorRetry(error: e, onRetry: () => ref.invalidate(payoutProvider)),
        data: (d) {
          if (!_filled) {
            _filled = true;
            _upi.text = (d['upi'] as String?) ?? '';
            _name.text = (d['name'] as String?) ?? '';
          }
          final has = d['upi'] != null;
          return ListView(padding: const EdgeInsets.all(S.screen), children: [
            Text(l.payoutBody, style: T.body15),
            const SizedBox(height: S.s4),
            if (has)
              Padding(
                padding: const EdgeInsets.only(bottom: S.s4),
                child: Row(children: [
                  const Icon(PhosphorIconsFill.checkCircle, size: 18, color: C.success),
                  const SizedBox(width: S.s2),
                  Expanded(child: Text(l.payoutOn, style: T.strong.copyWith(color: C.success))),
                ]),
              ),
            TextField(
              controller: _upi,
              autocorrect: false,
              keyboardType: TextInputType.emailAddress,
              inputFormatters: [LengthLimitingTextInputFormatter(80), FilteringTextInputFormatter.deny(RegExp(r'\s'))],
              decoration: InputDecoration(labelText: l.upiId, hintText: 'yourname@okaxis', helperText: l.payoutNoNumber, helperMaxLines: 2),
            ),
            const SizedBox(height: S.s3),
            TextField(
              controller: _name,
              textCapitalization: TextCapitalization.words,
              inputFormatters: [LengthLimitingTextInputFormatter(60)],
              decoration: InputDecoration(labelText: l.payoutName, helperText: l.payoutNameHelp, helperMaxLines: 2),
            ),
            if (_error != null) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(_error!, style: T.secondary.copyWith(color: C.danger))),
            const SizedBox(height: S.s5),
            Btn(l.payoutSave, loading: _busy, onPressed: _save),
            if (has) ...[const SizedBox(height: S.s2), Btn(l.payoutRemove, kind: BtnKind.text, onPressed: _busy ? null : _remove)],
            const SizedBox(height: S.s5),
            _Note(PhosphorIconsRegular.money, l.payoutCash),
            const SizedBox(height: S.s3),
            _Note(PhosphorIconsRegular.shieldCheck, l.payoutSafe),
          ]);
        },
      ),
    );
  }
}

// ---------------------------------------------------------------- earnings (lister)

final earningsProvider = FutureProvider.autoDispose.family<Json, String?>((ref, month) => ref.watch(repoProvider).earnings(month));

class EarningsScreen extends ConsumerStatefulWidget {
  const EarningsScreen({super.key});
  @override
  ConsumerState<EarningsScreen> createState() => _EarningsScreenState();
}

class _EarningsScreenState extends ConsumerState<EarningsScreen> {
  String? _month;

  String _shift(String month, int by) {
    final p = month.split('-').map(int.parse).toList();
    final d = DateTime(p[0], p[1] + by);
    return '${d.year}-${d.month.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final e = ref.watch(earningsProvider(_month));
    final canBoost = ref.watch(canBoostProvider);
    final lang = _lang(context);
    final now = DateTime.now();
    final thisMonth = '${now.year}-${now.month.toString().padLeft(2, '0')}';
    return Scaffold(
      appBar: AppBar(title: Text(l.earnTitle)),
      body: e.when(
        loading: () => const ListSkeleton(rows: 4),
        error: (err, _) => ErrorRetry(error: err, onRetry: () => ref.invalidate(earningsProvider(_month))),
        data: (d) {
          final month = d['month'] as String;
          final months = (d['months'] as List).cast<Json>();
          final top = (d['topItems'] as List).cast<Json>();
          final idle = (d['idleItems'] as List).cast<Json>();
          final unpaid = (d['unpaid'] as List).cast<Json>();
          final earned = d['earnedPaise'] as int;
          final maxBar = months.fold<int>(1, (m, x) => (x['earnedPaise'] as int) > m ? x['earnedPaise'] as int : m);
          return RefreshIndicator(
            onRefresh: () => ref.refresh(earningsProvider(_month).future),
            child: ListView(padding: const EdgeInsets.fromLTRB(S.screen, S.s2, S.screen, S.s8), children: [
              // Month switcher and the total.
              Container(
                padding: const EdgeInsets.fromLTRB(S.s4, S.s2, S.s4, S.s4),
                decoration: BoxDecoration(color: C.primary, borderRadius: BorderRadius.circular(R.card)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Expanded(child: Text(monthYear(month, lang), style: T.strong.copyWith(color: C.onPrimaryMuted))),
                    IconButton(tooltip: l.earnPrev, onPressed: () => setState(() => _month = _shift(month, -1)), icon: const Icon(PhosphorIconsRegular.caretLeft, color: C.onPrimary, size: 20)),
                    IconButton(tooltip: l.earnNext, onPressed: month == thisMonth ? null : () => setState(() => _month = _shift(month, 1)), icon: Icon(PhosphorIconsRegular.caretRight, color: month == thisMonth ? C.onPrimarySoft : C.onPrimary, size: 20)),
                  ]),
                  Text(rupees(earned), style: T.priceLarge.copyWith(fontSize: 34, color: C.onPrimary)),
                  Text(earned == 0 ? l.earnNone : l.earnFrom(d['rentals'] as int), style: T.secondary.copyWith(color: C.onPrimaryMuted)),
                  const SizedBox(height: S.s4),
                  Row(children: [
                    Expanded(child: _Split(l.earnUpi, rupees(d['upiPaise'] as int))),
                    Container(width: 1, height: 32, color: C.onPrimarySoft),
                    const SizedBox(width: S.s4),
                    Expanded(child: _Split(l.earnCash, rupees(d['cashPaise'] as int))),
                  ]),
                ]),
              ),
              const SizedBox(height: S.s2),
              Text(l.earnNote, style: T.label),
              const SizedBox(height: S.s5),
              Text(l.earn6, style: T.h3),
              const SizedBox(height: S.s3),
              SizedBox(
                height: 132,
                child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  for (final m in months)
                    Expanded(
                      child: InkWell(
                        onTap: () => setState(() => _month = m['month'] as String),
                        borderRadius: BorderRadius.circular(R.input),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: S.s1),
                          child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [
                            Text((m['earnedPaise'] as int) == 0 ? '' : _compact(m['earnedPaise'] as int), style: T.label.copyWith(fontSize: 10)),
                            const SizedBox(height: 2),
                            AnimatedContainer(
                              duration: M.normal,
                              height: 4 + 80 * (m['earnedPaise'] as int) / maxBar,
                              decoration: BoxDecoration(color: m['month'] == month ? C.primary : C.accentLine, borderRadius: BorderRadius.circular(R.chip / 2)),
                            ),
                            const SizedBox(height: S.s1),
                            Text(DateFormat('MMM', lang).format(DateTime.parse('${m['month']}-01')), style: T.label.copyWith(color: m['month'] == month ? C.ink : C.ink2, fontWeight: m['month'] == month ? FontWeight.w700 : null)),
                          ]),
                        ),
                      ),
                    ),
                ]),
              ),
              if (unpaid.isNotEmpty) ...[
                const SizedBox(height: S.s5),
                Text(l.earnUnpaid, style: T.h3),
                Text(l.earnUnpaidHint, style: T.secondary),
                const SizedBox(height: S.s2),
                for (final u in unpaid)
                  Padding(
                    padding: const EdgeInsets.only(bottom: S.s2),
                    child: CardBox(
                      padding: const EdgeInsets.symmetric(horizontal: S.s4, vertical: S.s3),
                      onTap: u['chatId'] == null ? null : () => context.push('/chat/${u['chatId']}'),
                      child: Row(children: [
                        const Icon(PhosphorIconsRegular.hourglassMedium, color: C.warning, size: 20),
                        const SizedBox(width: S.s3),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(u['item'] as String, style: T.strong, overflow: TextOverflow.ellipsis),
                            Text('${u['renter']} · ${_day(context, u['startDate'] as String)}', style: T.label),
                          ]),
                        ),
                        Text(rupees(u['rentPaise'] as int), style: T.strong),
                        const SizedBox(width: S.s1),
                        const Icon(PhosphorIconsRegular.caretRight, size: 16, color: C.ink2),
                      ]),
                    ),
                  ),
              ],
              const SizedBox(height: S.s5),
              Text(l.earnTop, style: T.h3),
              const SizedBox(height: S.s2),
              if (top.isEmpty)
                Text(l.earnTopNone, style: T.secondary)
              else
                for (final (i, t) in top.indexed)
                  Padding(
                    padding: const EdgeInsets.only(bottom: S.s2),
                    child: CardBox(
                      padding: const EdgeInsets.all(S.s3),
                      onTap: () => context.push('/item/${t['id']}'),
                      child: Row(children: [
                        SizedBox(width: 52, child: Photo(t['thumbnail'] as String?, ratio: 1)),
                        const SizedBox(width: S.s3),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Row(children: [
                              if (i == 0) ...[const Icon(PhosphorIconsFill.crown, size: 14, color: C.accent), const SizedBox(width: S.s1)],
                              Flexible(child: Text(t['title'] as String, style: T.strong, overflow: TextOverflow.ellipsis)),
                            ]),
                            Text(l.earnBookings(t['bookings'] as int), style: T.label),
                          ]),
                        ),
                        if ((t['earnedPaise'] as int) > 0) Text(rupees(t['earnedPaise'] as int), style: T.strong.copyWith(color: C.primary)),
                      ]),
                    ),
                  ),
              if (idle.isNotEmpty) ...[
                const SizedBox(height: S.s5),
                Text(l.earnIdle, style: T.h3),
                Text(canBoost ? l.earnIdleHint : l.earnIdleShareHint, style: T.secondary),
                const SizedBox(height: S.s2),
                for (final it in idle)
                  Padding(
                    padding: const EdgeInsets.only(bottom: S.s2),
                    child: CardBox(
                      padding: const EdgeInsets.all(S.s3),
                      child: Row(children: [
                        SizedBox(width: 52, child: Photo(it['thumbnail'] as String?, ratio: 1)),
                        const SizedBox(width: S.s3),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(it['title'] as String, style: T.strong, overflow: TextOverflow.ellipsis),
                            Text(l.earnIdleLine(it['daysListed'] as int, it['views'] as int), style: T.label),
                          ]),
                        ),
                        const SizedBox(width: S.s2),
                        it['boosted'] == true
                            ? Tag(l.earnBoosted)
                            : canBoost
                                ? Btn(l.boost, full: false, dense: true, kind: BtnKind.secondary, icon: PhosphorIconsRegular.lightning, onPressed: () => context.push('/boost/${it['id']}'))
                                : Btn(l.share, full: false, dense: true, kind: BtnKind.secondary, icon: PhosphorIconsRegular.shareNetwork, onPressed: () => context.push('/share/${it['id']}')),
                      ]),
                    ),
                  ),
              ],
            ]),
          );
        },
      ),
    );
  }

  static String _compact(int paise) {
    final r = paise ~/ 100;
    if (r >= 100000) return '₹${(r / 100000).toStringAsFixed(1)}L';
    if (r >= 1000) return '₹${(r / 1000).toStringAsFixed(r >= 10000 ? 0 : 1)}k';
    return '₹$r';
  }
}

class _Split extends StatelessWidget {
  const _Split(this.k, this.v);
  final String k, v;
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(k, style: T.label.copyWith(color: C.onPrimaryMuted)),
        Text(v, style: T.strong.copyWith(color: C.onPrimary, fontSize: 16)),
      ]);
}

// ---------------------------------------------------------------- trust level

String trustLabel(L l, String level) => switch (level) { 'TRUSTED' => l.trustTRUSTED, 'RISING' => l.trustRISING, _ => l.trustNEW };

/// Small level tag for an owner; tap for the plain facts behind it.
class TrustChip extends StatelessWidget {
  const TrustChip(this.trust, {super.key, required this.name});
  final Json? trust;
  final String name;
  @override
  Widget build(BuildContext context) {
    final t = trust;
    if (t == null) return const SizedBox.shrink();
    final l = L.of(context);
    final level = t['level'] as String;
    final trusted = level == 'TRUSTED';
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => showTrustSheet(context, t, name),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: S.s2, vertical: 2),
        decoration: BoxDecoration(color: trusted ? C.primary : C.primarySoft, borderRadius: BorderRadius.circular(R.pill)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(trusted ? PhosphorIconsFill.shieldCheck : PhosphorIconsRegular.shieldCheck, size: 13, color: trusted ? C.onPrimary : C.primary),
          const SizedBox(width: 3),
          Text(trustLabel(l, level), style: T.label.copyWith(fontSize: 11, fontWeight: FontWeight.w700, color: trusted ? C.onPrimary : C.primary)),
        ]),
      ),
    );
  }
}

void showTrustSheet(BuildContext context, Json t, String name) {
  final l = L.of(context);
  final f = t['facts'] as Json;
  final rating = f['rating'] as Json?;
  final avg = (rating?['avg'] as num?)?.toDouble();
  final count = (rating?['count'] as int?) ?? 0;
  Widget fact(IconData i, String text, bool good) => Padding(
        padding: const EdgeInsets.symmetric(vertical: S.s1 + 2),
        child: Row(children: [
          Icon(i, size: 20, color: good ? C.primary : C.ink2),
          const SizedBox(width: S.s3),
          Expanded(child: Text(text, style: T.body15)),
        ]),
      );
  showModalBottomSheet<void>(
    context: context,
    builder: (ctx) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(S.screen, 0, S.screen, S.screen),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('$name · ${trustLabel(l, t['level'] as String)}', style: T.h2),
          const SizedBox(height: S.s1),
          Text(t['level'] == 'TRUSTED' ? l.trustTrustedBody : l.trustAbout, style: T.secondary),
          const SizedBox(height: S.s3),
          fact(PhosphorIconsRegular.identificationCard, f['verified'] == true ? l.trustFactId : l.trustFactNoId, f['verified'] == true),
          fact(PhosphorIconsRegular.handshake, l.trustFactRentals(f['rentalsDone'] as int), (f['rentalsDone'] as int) > 0),
          fact(PhosphorIconsRegular.star, avg == null || count == 0 ? l.noRatingsYet : l.trustFactRating(avg.toStringAsFixed(1), count), avg != null),
          if (f['replyRate'] != null) fact(PhosphorIconsRegular.chatCircleDots, l.trustFactReply(f['replyRate'] as int), true),
          fact(PhosphorIconsRegular.calendarCheck, l.memberSince(monthYear(f['memberSince'] as String, _lang(context))), true),
        ]),
      ),
    ),
  );
}

final myTrustProvider = FutureProvider.autoDispose<Json>((ref) => ref.watch(repoProvider).myTrust());

/// The lister's own checklist: what is done and what is left to be Trusted.
class ProfileStrengthCard extends ConsumerWidget {
  const ProfileStrengthCard({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final t = ref.watch(myTrustProvider).value;
    if (t == null) return const SizedBox.shrink();
    final rules = t['rules'] as Json;
    final checks = (t['checks'] as List).cast<Json>();
    final done = checks.where((c) => c['done'] == true).length;
    final trusted = t['level'] == 'TRUSTED';
    String label(String key) => switch (key) {
          'ID' => l.trustChkID,
          'RENTALS' => l.trustChkRENTALS(rules['rentals'] as int),
          'RATING' => l.trustChkRATING('${rules['rating']}', rules['ratings'] as int),
          'REPLIES' => l.trustChkREPLIES(rules['replyRate'] as int),
          _ => l.trustChkMEMBER(rules['memberDays'] as int),
        };
    return Padding(
      padding: const EdgeInsets.fromLTRB(S.screen, 0, S.screen, S.s3),
      child: CardBox(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(child: Text(l.strengthTitle, style: T.h3)),
            TrustChip(t, name: l.you),
          ]),
          const SizedBox(height: S.s2),
          Row(children: [
            for (var i = 0; i < checks.length; i++) ...[
              if (i > 0) const SizedBox(width: S.s1),
              Expanded(child: AnimatedContainer(duration: M.normal, height: 6, decoration: BoxDecoration(color: i < done ? C.primary : C.neutralSoft, borderRadius: BorderRadius.circular(R.pill)))),
            ],
          ]),
          const SizedBox(height: S.s2),
          Text(trusted ? l.strengthTrusted : l.strengthLeft(done, checks.length), style: T.secondary),
          const SizedBox(height: S.s2),
          for (final c in checks)
            InkWell(
              onTap: c['key'] == 'ID' && c['done'] != true ? () => context.push('/id-verify') : null,
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: S.s1 + 1),
                child: Row(children: [
                  Icon(c['done'] == true ? PhosphorIconsFill.checkCircle : PhosphorIconsRegular.circle, size: 18, color: c['done'] == true ? C.primary : C.inputLine),
                  const SizedBox(width: S.s2),
                  Expanded(child: Text(label(c['key'] as String), style: T.body15.copyWith(fontSize: 14, color: c['done'] == true ? C.ink : C.ink2))),
                  if (c['key'] == 'ID' && c['done'] != true) Text(l.trustDoIt, style: T.label.copyWith(color: C.primary, fontWeight: FontWeight.w700)),
                ]),
              ),
            ),
        ]),
      ),
    );
  }
}

/// Model of one money line on a rental.
class RentPay {
  RentPay.fromJson(Json j)
      : kind = j['kind'] as String,
        amountPaise = j['amountPaise'] as int,
        status = j['status'] as String,
        method = j['method'] as String?,
        utrLast4 = j['utrLast4'] as String?;
  final String kind, status;
  final int amountPaise;
  final String? method, utrLast4;
}
