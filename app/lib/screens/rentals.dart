import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/format.dart';
import '../data/models.dart';
import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/icons.dart';
import '../theme/tokens.dart';
import '../widgets/celebrate.dart';
import '../widgets/common.dart';
import '../widgets/motion.dart';
import 'availability.dart';
import 'rent_money.dart';

// ---------------------------------------------------------------- model

class RentalInfo {
  RentalInfo.fromJson(Json j)
      : id = j['id'] as String,
        chatId = j['chatId'] as String?,
        role = j['role'] as String,
        listingId = (j['listing'] as Json)['id'] as String,
        listingTitle = (j['listing'] as Json)['title'] as String,
        otherName = j['otherName'] as String,
        start = DateTime.parse(j['startDate'] as String),
        end = DateTime.parse(j['endDate'] as String),
        days = j['days'] as int,
        rentPaise = j['rentPaise'] as int,
        depositPaise = j['depositPaise'] as int,
        note = j['note'] as String?,
        status = j['status'] as String,
        handoverNote = j['handoverNote'] as String?,
        returnNote = j['returnNote'] as String?,
        handoverPhotos = (j['handoverPhotos'] as List).cast<String>(),
        returnPhotos = (j['returnPhotos'] as List).cast<String>(),
        handedAt = _at(j['handedAt']),
        returnedAt = _at(j['returnedAt']),
        seekerCheck = j['seekerCheck'] as String?,
        seekerCheckAt = _at(j['seekerCheckAt']),
        seekerNote = j['seekerNote'] as String?,
        seekerPhotos = ((j['seekerPhotos'] as List?) ?? const []).cast<String>(),
        returnCondition = j['returnCondition'] as String?,
        depositReturned = j['depositReturned'] as bool?,
        photosRemoved = j['photosRemoved'] == true,
        issues = ((j['issues'] as List?) ?? const []).cast<Json>(),
        reportKinds = (((j['can'] as Json)['report'] as List?) ?? const []).cast<String>(),
        myRating = (j['myReview'] as Json?)?['rating'] as int?,
        theirRating = (j['theirReview'] as Json?)?['rating'] as int?,
        bookingRef = (j['bookingRef'] as String?) ?? '',
        receiptNo = j['receiptNo'] as String?,
        payOpensOn = (j['payOpensOn'] as String?) ?? (j['startDate'] as String),
        agreedAt = _at((j['agreement'] as Json?)?['agreedAt']),
        payments = [for (final p in (j['payments'] as List?) ?? const []) RentPay.fromJson(p as Json)],
        pickupText = (j['pickup'] as Json?)?['text'] as String?,
        pickupLat = ((j['pickup'] as Json?)?['lat'] as num?)?.toDouble(),
        pickupLng = ((j['pickup'] as Json?)?['lng'] as num?)?.toDouble(),
        can = (j['can'] as Json).map((k, v) => MapEntry(k, v == true));
  /// Where to collect the item. Only the two people see it, only while the rental is on.
  final String? pickupText;
  final double? pickupLat, pickupLng;
  /// QK-XXXXXXXX, printed on the agreement and in the UPI note.
  final String bookingRef, payOpensOn;
  final String? receiptNo;
  final DateTime? agreedAt;
  /// Rent and deposit lines: DUE, CLAIMED, RECEIVED or NOT_RECEIVED.
  final List<RentPay> payments;
  final String id, role, listingId, listingTitle, otherName, status;
  final String? chatId, note, handoverNote, returnNote, seekerCheck, seekerNote, returnCondition;
  final DateTime start, end;
  final DateTime? handedAt, returnedAt, seekerCheckAt;
  final int days, rentPaise, depositPaise;
  final List<String> handoverPhotos, returnPhotos, seekerPhotos;
  final bool? depositReturned;
  final bool photosRemoved;
  final List<Json> issues;
  /// Problems this person can still raise (DAMAGE, NOT_RETURNED, NOT_AS_SHOWN, DEPOSIT_NOT_RETURNED).
  final List<String> reportKinds;
  final int? myRating, theirRating;
  final Map<String, bool> can;
  bool get isOwner => role == 'owner';
  bool get open => status == 'PROPOSED' || status == 'CONFIRMED' || status == 'ACTIVE' || (status == 'RETURNED' && can['review'] == true);
}

DateTime? _at(Object? v) => v == null ? null : DateTime.parse(v as String).toLocal();
String _when(BuildContext c, DateTime d) => DateFormat('d MMM, h:mm a', Localizations.localeOf(c).languageCode).format(d);

String _ymd(DateTime d) => '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
String _short(BuildContext c, DateTime d) => DateFormat('d MMM', Localizations.localeOf(c).languageCode).format(d);
String _range(BuildContext c, DateTime a, DateTime b) => a == b ? _short(c, a) : '${_short(c, a)} – ${_short(c, b)}';

// ---------------------------------------------------------------- stars

class Stars extends StatelessWidget {
  const Stars(this.value, {super.key, this.size = 16, this.onPick});
  final double value;
  final double size;
  final ValueChanged<int>? onPick;
  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        for (var i = 1; i <= 5; i++)
          GestureDetector(
            onTap: onPick == null
                ? null
                : () {
                    HapticFeedback.selectionClick();
                    onPick!(i);
                  },
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: onPick == null ? 0 : 4),
              child: AnimatedScale(
                scale: onPick != null && i <= value ? 1.12 : 1,
                duration: M.fast,
                child: Icon(i <= value.round() ? PhosphorIconsFill.star : PhosphorIconsRegular.star, size: size, color: i <= value.round() ? C.gold : C.inputLine),
              ),
            ),
          ),
      ]);
}

/// "★ 4.8 · 12 ratings", or "New on Quickett".
class RatingLine extends StatelessWidget {
  const RatingLine({super.key, required this.avg, required this.count, this.onTap});
  final double? avg;
  final int count;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    if (avg == null || count == 0) return Text(l.noRatingsYet, style: T.label.copyWith(color: C.goldInk));
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        const Icon(PhosphorIconsFill.star, size: 15, color: C.gold),
        const SizedBox(width: 3),
        Text(avg!.toStringAsFixed(1), style: T.strong.copyWith(fontSize: 14)),
        Text(' · ${l.reviewsCount(count)}', style: T.label),
      ]),
    );
  }
}

// ---------------------------------------------------------------- card shown in the chat

class RentalCard extends ConsumerStatefulWidget {
  const RentalCard(this.r, {super.key, required this.onChanged});
  final RentalInfo r;
  final VoidCallback onChanged;
  @override
  ConsumerState<RentalCard> createState() => _RentalCardState();
}

class _RentalCardState extends ConsumerState<RentalCard> {
  bool _busy = false;

  Future<void> _do(String action) async {
    final l = L.of(context);
    setState(() => _busy = true);
    try {
      await ref.read(repoProvider).rentalAction(widget.r.id, action);
      if (!mounted) return;
      widget.onChanged();
    } catch (e) {
      if (mounted) toast(context, errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _confirm() async {
    final l = L.of(context);
    final ok = await showAgreeSheet(context, ref, widget.r);
    if (!ok || !mounted) return;
    await celebrate(context, level: Cheer.medium, title: l.rentConfirmedToast, body: l.agrDoneBody(_range(context, widget.r.start, widget.r.end)));
    widget.onChanged();
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final r = widget.r;
    final (label, fg, bg) = switch (r.status) {
      'PROPOSED' => (r.role == 'owner' ? l.rentStatusPROPOSED(r.otherName) : l.rentStatusPROPOSEDSeeker(r.otherName), C.goldInk, C.goldSoft),
      'CONFIRMED' => (l.rentStatusCONFIRMED, C.primaryDark, C.primarySoft),
      'ACTIVE' => (l.rentStatusACTIVE, C.ink, C.peach),
      'RETURNED' => (l.rentStatusRETURNED, C.primaryDark, C.primarySoft),
      'DECLINED' => (l.rentStatusDECLINED, C.ink2, C.neutralSoft),
      'EXPIRED' => (l.rentStatusEXPIRED, C.ink2, C.neutralSoft),
      _ => (l.rentStatusCANCELLED, C.ink2, C.neutralSoft),
    };
    final buttons = <Widget>[
      // The renter reads and accepts the rental agreement as part of confirming.
      if (r.can['confirm'] == true) Expanded(child: Btn(l.rentConfirm, loading: _busy, onPressed: _confirm)),
      if (r.can['decline'] == true) Expanded(child: Btn(l.rentDecline, kind: BtnKind.secondary, onPressed: _busy ? null : () => _do('decline'))),
      if (r.can['handover'] == true) Expanded(child: Btn(l.rentHandover, icon: PhosphorIconsRegular.camera, onPressed: () => showStepSheet(context, ref, r, returned: false).then((ok) => ok ? widget.onChanged() : null))),
      if (r.can['markReturned'] == true) Expanded(child: Btn(l.rentMarkReturned, icon: PhosphorIconsRegular.camera, onPressed: () => showStepSheet(context, ref, r, returned: true).then((ok) => ok ? widget.onChanged() : null))),
      if (r.can['review'] == true) Expanded(child: Btn(l.rentRate(r.otherName), kind: BtnKind.primary, icon: PhosphorIconsFill.star, onPressed: () => showReviewSheet(context, ref, r).then((ok) => ok ? widget.onChanged() : null))),
      // The renter can book the same item again: the chat if it is still there, else the item page.
      if (!r.isOwner && r.status == 'RETURNED' && r.can['review'] != true)
        Expanded(child: Btn(l.rentAgain, kind: BtnKind.secondary, icon: PhosphorIconsRegular.arrowClockwise, onPressed: () => context.push(r.chatId != null ? '/chat/${r.chatId}' : '/item/${r.listingId}'))),
    ];
    return FadeSlideIn(
      child: Container(
        margin: const EdgeInsets.fromLTRB(S.s3, S.s2, S.s3, 0),
        padding: const EdgeInsets.all(S.s3),
        decoration: BoxDecoration(color: C.surface, borderRadius: BorderRadius.circular(R.card), border: Border.all(color: C.line)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(color: C.primary, borderRadius: BorderRadius.circular(R.input)),
              child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                Text(DateFormat('d').format(r.start), style: T.strong.copyWith(color: C.surface, height: 1)),
                Text(DateFormat('MMM', Localizations.localeOf(context).languageCode).format(r.start), style: T.label.copyWith(color: C.onPrimaryMuted, fontSize: 11, height: 1.2)),
              ]),
            ),
            const SizedBox(width: S.s3),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${_range(context, r.start, r.end)} · ${l.rentDays(r.days)}', style: T.strong),
                Text(l.rentRentLine(rupees(r.rentPaise), rupees(r.depositPaise)), style: T.secondary),
              ]),
            ),
            if (r.can['cancel'] == true || r.reportKinds.isNotEmpty)
              PopupMenuButton<String>(
                tooltip: l.more,
                onSelected: (v) => v == 'cancel' ? _do('cancel') : showIssueSheet(context, ref, r).then((ok) => ok ? widget.onChanged() : null),
                itemBuilder: (_) => [
                  if (r.reportKinds.isNotEmpty) PopupMenuItem(value: 'report', child: Text(l.issueReport)),
                  if (r.can['cancel'] == true) PopupMenuItem(value: 'cancel', child: Text(l.rentCancel, style: const TextStyle(color: C.danger))),
                ],
              ),
          ]),
          const SizedBox(height: S.s2),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: S.s2 + 2, vertical: 3),
            decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(R.pill)),
            child: Text(label, style: T.label.copyWith(color: fg, fontWeight: FontWeight.w600)),
          ),
          if (r.note != null) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(r.note!, style: T.secondary)),
          if (r.status == 'CONFIRMED' || r.status == 'ACTIVE') PickupBox(r, onChanged: widget.onChanged),
          if (r.status == 'CONFIRMED' || r.status == 'ACTIVE' || r.status == 'RETURNED') RentalMoney(r, onChanged: widget.onChanged),
          if (r.handedAt != null) _Proof(l.rentHandedNote, r.handoverNote, r.handoverPhotos, at: r.handedAt),
          if (r.can['check'] == true) _CheckPrompt(r, onChanged: widget.onChanged),
          if (r.seekerCheck != null)
            _Proof(
              r.seekerCheck == 'OK' ? (r.isOwner ? l.checkTheyOk(r.otherName) : l.checkYouOk) : (r.isOwner ? l.checkTheyProblem(r.otherName) : l.checkYouProblem),
              r.seekerNote,
              r.seekerPhotos,
              at: r.seekerCheckAt,
              warn: r.seekerCheck == 'PROBLEM',
            ),
          if (r.returnedAt != null)
            _Proof(
              '${l.rentReturnedNote} · ${switch (r.returnCondition) { 'DAMAGE' => l.condDamage, 'MISSING' => l.condMissing, _ => l.condOk }}',
              r.returnNote,
              r.returnPhotos,
              at: r.returnedAt,
              warn: r.returnCondition != null && r.returnCondition != 'OK',
              extra: r.depositPaise > 0 && r.depositReturned != null ? (r.depositReturned! ? l.depositBack(rupees(r.depositPaise)) : l.depositKept(rupees(r.depositPaise))) : null,
            ),
          if (r.photosRemoved) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(l.photosRemoved, style: T.label)),
          for (final i in r.issues) _IssueLine(i, otherName: r.otherName),
          if (r.myRating != null || r.theirRating != null)
            Padding(
              padding: const EdgeInsets.only(top: S.s2),
              child: Wrap(spacing: S.s4, runSpacing: S.s1, children: [
                if (r.myRating != null) Row(mainAxisSize: MainAxisSize.min, children: [Text('${l.rentYourRating} ', style: T.label), Stars(r.myRating!.toDouble(), size: 14)]),
                if (r.theirRating != null) Row(mainAxisSize: MainAxisSize.min, children: [Text('${l.rentTheirRating(r.otherName)} ', style: T.label), Stars(r.theirRating!.toDouble(), size: 14)]),
              ]),
            ),
          if (buttons.isNotEmpty) ...[
            const SizedBox(height: S.s3),
            Row(children: [for (final (i, b) in buttons.indexed) ...[if (i > 0) const SizedBox(width: S.s2), b]]),
          ],
        ]),
      ),
    );
  }
}

class _Proof extends StatelessWidget {
  const _Proof(this.title, this.note, this.photos, {this.at, this.warn = false, this.extra});
  final String title;
  final String? note, extra;
  final List<String> photos;
  final DateTime? at;
  final bool warn;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: S.s3),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            if (warn) const Padding(padding: EdgeInsets.only(right: S.s1), child: Icon(PhosphorIconsRegular.warningCircle, size: 15, color: C.danger)),
            Expanded(child: Text(title, style: T.label.copyWith(fontWeight: FontWeight.w600, color: warn ? C.danger : C.ink))),
            if (at != null) Text(_when(context, at!), style: T.label),
          ]),
          if (note != null) Padding(padding: const EdgeInsets.only(top: 2), child: Text(note!, style: T.secondary)),
          if (extra != null) Padding(padding: const EdgeInsets.only(top: 2), child: Text(extra!, style: T.label)),
          if (photos.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: S.s1 + 2),
              child: Row(children: [
                for (final (i, p) in photos.indexed)
                  Padding(
                    padding: const EdgeInsets.only(right: S.s2),
                    child: GestureDetector(
                      onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(fullscreenDialog: true, builder: (_) => PhotoZoom(photos, i))),
                      child: SizedBox(width: 56, child: Photo(p, ratio: 1)),
                    ),
                  ),
              ]),
            ),
        ]),
      );
}

/// Shown to the renter for 48 hours after handover.
class _CheckPrompt extends ConsumerStatefulWidget {
  const _CheckPrompt(this.r, {required this.onChanged});
  final RentalInfo r;
  final VoidCallback onChanged;
  @override
  ConsumerState<_CheckPrompt> createState() => _CheckPromptState();
}

class _CheckPromptState extends ConsumerState<_CheckPrompt> {
  bool _busy = false;
  Future<void> _ok() async {
    final l = L.of(context);
    setState(() => _busy = true);
    try {
      await ref.read(repoProvider).rentalAction(widget.r.id, 'received', {'ok': true});
      if (mounted) toast(context, l.checkThanks);
      widget.onChanged();
    } catch (e) {
      if (mounted) toast(context, errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return Container(
      margin: const EdgeInsets.only(top: S.s3),
      padding: const EdgeInsets.all(S.s3),
      decoration: BoxDecoration(color: C.primarySoft, borderRadius: BorderRadius.circular(R.input)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(l.checkTitle, style: T.strong),
        const SizedBox(height: 2),
        Text(l.checkBody(widget.r.otherName), style: T.secondary),
        const SizedBox(height: S.s3),
        // Stacked, so both labels fit in Hindi and at large text sizes.
        Btn(l.checkOk, loading: _busy, icon: PhosphorIconsRegular.check, onPressed: _ok),
        const SizedBox(height: S.s1),
        Btn(l.checkProblem, kind: BtnKind.text, icon: PhosphorIconsRegular.warningCircle, onPressed: _busy ? null : () => showCheckSheet(context, ref, widget.r).then((ok) => ok ? widget.onChanged() : null)),
      ]),
    );
  }
}

String issueKindLabel(L l, String kind) => switch (kind) {
      'DAMAGE' => l.issueDAMAGE,
      'NOT_RETURNED' => l.issueNOT_RETURNED,
      'NOT_AS_SHOWN' => l.issueNOT_AS_SHOWN,
      _ => l.issueDEPOSIT_NOT_RETURNED,
    };

class _IssueLine extends StatelessWidget {
  const _IssueLine(this.i, {required this.otherName});
  final Json i;
  final String otherName;
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final open = i['status'] == 'OPEN';
    final kind = issueKindLabel(l, i['kind'] as String);
    return Container(
      margin: const EdgeInsets.only(top: S.s2),
      padding: const EdgeInsets.symmetric(horizontal: S.s3, vertical: S.s2),
      decoration: BoxDecoration(color: open ? C.warningSoft : C.neutralSoft, borderRadius: BorderRadius.circular(R.input)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(open ? PhosphorIconsRegular.shieldWarning : PhosphorIconsRegular.shieldCheck, size: 18, color: open ? C.warning : C.success),
        const SizedBox(width: S.s2),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(i['mine'] == true ? l.issueYou(kind) : l.issueThem(otherName, kind), style: T.label.copyWith(color: C.ink, fontWeight: FontWeight.w600)),
            Text(open ? l.issueOpen : l.issueSorted(i['adminNote'] as String? ?? ''), style: T.label),
          ]),
        ),
      ]),
    );
  }
}

/// Camera tiles: taken photos with a remove button, and an add tile until [max].
class PhotoRow extends StatelessWidget {
  const PhotoRow({super.key, required this.photos, required this.onAdd, required this.onRemove});
  final List<Uint8List> photos;
  final VoidCallback onAdd;
  final ValueChanged<int> onRemove;
  static const max = 4;
  @override
  Widget build(BuildContext context) => Wrap(spacing: S.s2, runSpacing: S.s2, children: [
        for (final (i, p) in photos.indexed)
          Stack(clipBehavior: Clip.none, children: [
            ClipRRect(borderRadius: BorderRadius.circular(R.input), child: Image.memory(p, width: 72, height: 72, fit: BoxFit.cover)),
            Positioned(
              right: -6,
              top: -6,
              child: IconButton.filled(
                iconSize: 14,
                constraints: const BoxConstraints(minWidth: 26, minHeight: 26),
                style: IconButton.styleFrom(backgroundColor: C.ink),
                onPressed: () => onRemove(i),
                icon: const Icon(PhosphorIconsBold.x, color: C.surface),
              ),
            ),
          ]),
        if (photos.length < max)
          // Pressable only animates; the InkWell does the tap.
          Pressable(
            onTap: onAdd,
            child: InkWell(
              onTap: onAdd,
              borderRadius: BorderRadius.circular(R.input),
              child: Ink(
                width: 72,
                height: 72,
                decoration: BoxDecoration(color: C.primarySoft, borderRadius: BorderRadius.circular(R.input), border: Border.all(color: C.primary.withValues(alpha: 0.3))),
                child: Icon(PhosphorIconsRegular.camera, color: C.primary, semanticLabel: L.of(context).rentPhotos),
              ),
            ),
          ),
      ]);
}

Future<Uint8List?> _shoot() async {
  final x = await ImagePicker().pickImage(source: ImageSource.camera, maxWidth: 1600, imageQuality: 85);
  return x?.readAsBytes();
}

Future<List<String>> _uploadAll(WidgetRef ref, List<Uint8List> photos) async {
  final repo = ref.read(repoProvider);
  return [for (final p in photos) await repo.upload('handover', p, 'image/jpeg')];
}

// ---------------------------------------------------------------- sheets

Future<bool> showProposeSheet(BuildContext context, WidgetRef ref, String chatId, String seekerName, {DateTime? start, DateTime? end, String? listingId}) async {
  // Starts with the dates the seeker asked for, when they asked from the item page.
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final initial = start != null && end != null && !start.isBefore(today) ? DateTimeRange(start: start, end: end) : null;
  final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (_) => _ProposeSheet(chatId: chatId, seekerName: seekerName, initial: initial, listingId: listingId));
  return ok == true;
}

class _ProposeSheet extends ConsumerStatefulWidget {
  const _ProposeSheet({required this.chatId, required this.seekerName, this.initial, this.listingId});
  final String chatId, seekerName;
  final String? listingId;
  final DateTimeRange? initial;
  @override
  ConsumerState<_ProposeSheet> createState() => _ProposeSheetState();
}

class _ProposeSheetState extends ConsumerState<_ProposeSheet> {
  late DateTimeRange? _range = widget.initial;
  final _rent = TextEditingController();
  final _deposit = TextEditingController();
  final _note = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _pick() async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    // Days already booked or closed cannot be picked.
    var taken = const <DateTime, String>{};
    final id = widget.listingId;
    if (id != null) {
      try {
        taken = busyDays(await ref.read(bookedProvider(id).future));
      } catch (_) {}
    }
    if (!mounted) return;
    final init = _range != null && rangeFree(taken, _range!.start, _range!.duration.inDays + 1) ? _range : null;
    final r = await showDateRangePicker(context: context, firstDate: today, lastDate: today.add(const Duration(days: 180)), initialDateRange: init, selectableDayPredicate: rangeRule(taken));
    if (r != null) setState(() => _range = r);
  }

  Future<void> _send() async {
    final l = L.of(context);
    if (_range == null) return _pick();
    setState(() {
      _busy = true;
      _error = null;
    });
    int? paise(TextEditingController c) => c.text.trim().isEmpty ? null : (int.tryParse(c.text.trim()) ?? 0) * 100;
    try {
      await ref.read(repoProvider).proposeRental(widget.chatId, startDate: _ymd(_range!.start), endDate: _ymd(_range!.end), rentPaise: paise(_rent), depositPaise: paise(_deposit), note: _note.text.trim());
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      setState(() => _error = errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return Padding(
      padding: EdgeInsets.fromLTRB(S.screen, 0, S.screen, MediaQuery.viewInsetsOf(context).bottom + S.screen),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(l.rentDatesTitle, style: T.h2),
          const SizedBox(height: S.s3),
          CardBox(
            onTap: _pick,
            child: Row(children: [
              const Icon(PhosphorIconsRegular.calendarBlank, color: C.primary),
              const SizedBox(width: S.s3),
              Expanded(
                child: Text(_range == null ? l.rentPickDates : '${_range!.start == _range!.end ? _short(context, _range!.start) : '${_short(context, _range!.start)} – ${_short(context, _range!.end)}'} · ${l.rentDays(_range!.end.difference(_range!.start).inDays + 1)}', style: T.strong),
              ),
              const Icon(PhosphorIconsRegular.caretRight, size: 16, color: C.ink2),
            ]),
          ),
          const SizedBox(height: S.s3),
          Row(children: [
            Expanded(child: TextField(controller: _rent, keyboardType: TextInputType.number, inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(7)], decoration: InputDecoration(labelText: l.rentAmount, helperText: l.rentAmountHint))),
            const SizedBox(width: S.s3),
            Expanded(child: TextField(controller: _deposit, keyboardType: TextInputType.number, inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(7)], decoration: InputDecoration(labelText: l.rentDeposit))),
          ]),
          const SizedBox(height: S.s3),
          TextField(controller: _note, maxLength: 300, decoration: InputDecoration(labelText: l.rentNote, hintText: l.rentNoteHint, counterText: '')),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(_error!, style: T.secondary.copyWith(color: C.danger))),
          const SizedBox(height: S.s4),
          Btn(l.rentSend(widget.seekerName), loading: _busy, icon: PhosphorIconsFill.paperPlaneRight, onPressed: _send),
        ]),
      ),
    );
  }
}

/// Handover (returned = false) or return (returned = true).
/// Handover needs at least 2 photos. Return asks how it came back and,
/// when there was a deposit, whether it was given back.
Future<bool> showStepSheet(BuildContext context, WidgetRef ref, RentalInfo r, {required bool returned}) async {
  final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (_) => _StepSheet(r: r, returned: returned));
  return ok == true;
}

const _minHandoverPhotos = 2;

class _StepSheet extends ConsumerStatefulWidget {
  const _StepSheet({required this.r, required this.returned});
  final RentalInfo r;
  final bool returned;
  @override
  ConsumerState<_StepSheet> createState() => _StepSheetState();
}

class _StepSheetState extends ConsumerState<_StepSheet> {
  final _note = TextEditingController();
  final _photos = <Uint8List>[];
  String _condition = 'OK';
  bool? _depositBack;
  bool _busy = false;
  String? _error;

  bool get _needsDeposit => widget.returned && widget.r.depositPaise > 0;
  bool get _problem => widget.returned && _condition != 'OK';

  /// What is still missing, in the order the person should fix it; null when ready.
  String? _missing(L l) {
    if (!widget.returned && _photos.length < _minHandoverPhotos) return l.rentPhotosMin(_minHandoverPhotos);
    if (_problem && _photos.isEmpty) return l.returnPhotoNeeded;
    if (_problem && _note.text.trim().isEmpty) return l.returnNoteNeeded;
    if (_needsDeposit && _depositBack == null) return l.depositAnswerNeeded;
    return null;
  }

  Future<void> _add() async {
    final b = await _shoot();
    if (b != null) setState(() => _photos.add(b));
  }

  Future<void> _save() async {
    final l = L.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final ids = await _uploadAll(ref, _photos);
      final note = _note.text.trim();
      await ref.read(repoProvider).rentalAction(widget.r.id, widget.returned ? 'return' : 'handover', {
        'photoIds': ids,
        if (note.isNotEmpty) 'note': note,
        if (widget.returned) 'condition': _condition,
        if (_needsDeposit) 'depositReturned': _depositBack,
      });
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      setState(() => _error = errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final missing = _missing(l);
    return Padding(
      padding: EdgeInsets.fromLTRB(S.screen, 0, S.screen, MediaQuery.viewInsetsOf(context).bottom + S.screen),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(widget.returned ? l.rentReturnTitle : l.rentHandoverTitle, style: T.h2),
          const SizedBox(height: S.s1),
          Text(widget.returned ? l.returnHelp(widget.r.otherName) : l.handoverHelp(widget.r.otherName), style: T.secondary),
          if (widget.returned) ...[
            const SizedBox(height: S.s4),
            Text(l.returnHow, style: T.label.copyWith(fontWeight: FontWeight.w600, color: C.ink)),
            const SizedBox(height: S.s2),
            Wrap(spacing: S.s2, runSpacing: S.s2, children: [
              for (final (v, t) in [('OK', l.condOk), ('DAMAGE', l.condDamage), ('MISSING', l.condMissing)])
                ChoiceChip(label: Text(t), selected: _condition == v, onSelected: (_) => setState(() => _condition = v)),
            ]),
            if (_problem) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(l.returnProblemHelp(widget.r.otherName), style: T.label.copyWith(color: C.warning))),
          ],
          const SizedBox(height: S.s4),
          Row(children: [
            Expanded(child: Text(l.rentPhotos, style: T.label.copyWith(fontWeight: FontWeight.w600, color: C.ink))),
            Text(widget.returned ? l.photoCount(_photos.length) : l.photoCountMin(_photos.length, _minHandoverPhotos), style: T.label),
          ]),
          const SizedBox(height: S.s2),
          PhotoRow(photos: _photos, onAdd: _add, onRemove: (i) => setState(() => _photos.removeAt(i))),
          const SizedBox(height: S.s3),
          TextField(
            controller: _note,
            maxLength: 300,
            maxLines: 2,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(labelText: _problem ? l.returnWhatWrong : l.rentNote, hintText: _problem ? l.returnWhatWrongHint : l.rentConditionHint, counterText: ''),
          ),
          if (_needsDeposit) ...[
            const SizedBox(height: S.s2),
            Text(l.depositQ(rupees(widget.r.depositPaise)), style: T.label.copyWith(fontWeight: FontWeight.w600, color: C.ink)),
            const SizedBox(height: S.s2),
            Wrap(spacing: S.s2, children: [
              ChoiceChip(label: Text(l.depositYes), selected: _depositBack == true, onSelected: (_) => setState(() => _depositBack = true)),
              ChoiceChip(label: Text(l.depositNo), selected: _depositBack == false, onSelected: (_) => setState(() => _depositBack = false)),
            ]),
            if (_depositBack == false) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(l.depositNoHelp, style: T.label)),
          ],
          if (_error != null) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(_error!, style: T.secondary.copyWith(color: C.danger))),
          const SizedBox(height: S.s4),
          if (missing != null) Padding(padding: const EdgeInsets.only(bottom: S.s2), child: Text(missing, style: T.label)),
          Btn(l.rentDone, loading: _busy, onPressed: missing == null ? _save : null),
        ]),
      ),
    );
  }
}

/// Renter says something is wrong at pickup: photo + note.
Future<bool> showCheckSheet(BuildContext context, WidgetRef ref, RentalInfo r) async {
  final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (_) => _ProblemSheet(r: r, kind: null));
  return ok == true;
}

/// "Report a problem" from the rental menu.
Future<bool> showIssueSheet(BuildContext context, WidgetRef ref, RentalInfo r) async {
  final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (_) => _ProblemSheet(r: r, kind: r.reportKinds.first));
  return ok == true;
}

class _ProblemSheet extends ConsumerStatefulWidget {
  /// kind == null: the pickup check. Otherwise a problem of that kind (changeable).
  const _ProblemSheet({required this.r, required this.kind});
  final RentalInfo r;
  final String? kind;
  @override
  ConsumerState<_ProblemSheet> createState() => _ProblemSheetState();
}

class _ProblemSheetState extends ConsumerState<_ProblemSheet> {
  final _note = TextEditingController();
  final _photos = <Uint8List>[];
  late String? _kind = widget.kind;
  bool _busy = false;
  String? _error;

  bool get _check => widget.kind == null;
  int get _minNote => _check ? 1 : 10;
  bool get _photoNeeded => _check || _kind == 'DAMAGE';

  String? _missing(L l) {
    if (_photoNeeded && _photos.isEmpty) return l.returnPhotoNeeded;
    if (_note.text.trim().length < _minNote) return _check ? l.returnNoteNeeded : l.issueNoteMin;
    return null;
  }

  Future<void> _add() async {
    final b = await _shoot();
    if (b != null) setState(() => _photos.add(b));
  }

  Future<void> _send() async {
    final l = L.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final ids = await _uploadAll(ref, _photos);
      final note = _note.text.trim();
      if (_check) {
        await ref.read(repoProvider).rentalAction(widget.r.id, 'received', {'ok': false, 'note': note, 'photoIds': ids});
      } else {
        await ref.read(repoProvider).rentalAction(widget.r.id, 'issue', {'kind': _kind, 'note': note, 'photoIds': ids});
      }
      if (!mounted) return;
      toast(context, l.issueSent);
      Navigator.pop(context, true);
    } catch (e) {
      setState(() => _error = errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final missing = _missing(l);
    return Padding(
      padding: EdgeInsets.fromLTRB(S.screen, 0, S.screen, MediaQuery.viewInsetsOf(context).bottom + S.screen),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(_check ? l.checkSheetTitle : l.issueReport, style: T.h2),
          const SizedBox(height: S.s1),
          Text(_check ? l.checkSheetHelp(widget.r.otherName) : l.issueHelp, style: T.secondary),
          if (!_check && widget.r.reportKinds.length > 1) ...[
            const SizedBox(height: S.s4),
            Wrap(spacing: S.s2, runSpacing: S.s2, children: [
              for (final k in widget.r.reportKinds) ChoiceChip(label: Text(issueKindLabel(l, k)), selected: _kind == k, onSelected: (_) => setState(() => _kind = k)),
            ]),
          ],
          const SizedBox(height: S.s4),
          Row(children: [
            Expanded(child: Text(l.rentPhotos, style: T.label.copyWith(fontWeight: FontWeight.w600, color: C.ink))),
            Text(_photoNeeded ? l.photoCountMin(_photos.length, 1) : l.photoCount(_photos.length), style: T.label),
          ]),
          const SizedBox(height: S.s2),
          PhotoRow(photos: _photos, onAdd: _add, onRemove: (i) => setState(() => _photos.removeAt(i))),
          const SizedBox(height: S.s3),
          TextField(
            controller: _note,
            maxLength: 600,
            maxLines: 3,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(labelText: l.returnWhatWrong, hintText: _check ? l.checkHint : l.issueHint, counterText: ''),
          ),
          if (!_check) Text(l.issueTermsNote, style: T.label),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(_error!, style: T.secondary.copyWith(color: C.danger))),
          const SizedBox(height: S.s4),
          if (missing != null) Padding(padding: const EdgeInsets.only(bottom: S.s2), child: Text(missing, style: T.label)),
          Btn(l.issueSend, loading: _busy, onPressed: missing == null ? _send : null),
        ]),
      ),
    );
  }
}

Future<bool> showReviewSheet(BuildContext context, WidgetRef ref, RentalInfo r) async {
  final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (_) => _ReviewSheet(r: r));
  return ok == true;
}

class _ReviewSheet extends ConsumerStatefulWidget {
  const _ReviewSheet({required this.r});
  final RentalInfo r;
  @override
  ConsumerState<_ReviewSheet> createState() => _ReviewSheetState();
}

class _ReviewSheetState extends ConsumerState<_ReviewSheet> {
  int _stars = 0;
  final _text = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _send() async {
    final l = L.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(repoProvider).rentalAction(widget.r.id, 'review', {'rating': _stars, if (_text.text.trim().isNotEmpty) 'text': _text.text.trim()});
      if (!mounted) return;
      Navigator.pop(context, true);
    } catch (e) {
      setState(() => _error = errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return Padding(
      padding: EdgeInsets.fromLTRB(S.screen, 0, S.screen, MediaQuery.viewInsetsOf(context).bottom + S.screen),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        Text(l.rentRateTitle(widget.r.otherName), style: T.h2, textAlign: TextAlign.center),
        const SizedBox(height: S.s1),
        Text(widget.r.listingTitle, style: T.secondary),
        const SizedBox(height: S.s4),
        Stars(_stars.toDouble(), size: 38, onPick: (v) => setState(() => _stars = v)),
        const SizedBox(height: S.s4),
        TextField(controller: _text, maxLength: 500, maxLines: 3, decoration: InputDecoration(hintText: l.rentRateHint, counterText: '')),
        if (_error != null) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(_error!, style: T.secondary.copyWith(color: C.danger))),
        const SizedBox(height: S.s4),
        Btn(l.rentRateSend, loading: _busy, onPressed: _stars == 0 ? null : _send),
      ]),
    );
  }
}

// ---------------------------------------------------------------- ratings list

final _reviewsProvider = FutureProvider.autoDispose.family<Json, String>((ref, id) => ref.watch(repoProvider).userReviews(id));

class ReviewsScreen extends ConsumerWidget {
  const ReviewsScreen({super.key, required this.userId});
  final String userId;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final r = ref.watch(_reviewsProvider(userId));
    return Scaffold(
      appBar: AppBar(title: Text(r.value == null ? '' : l.reviewsTitle(r.value!['firstName'] as String))),
      body: r.when(
        loading: () => const ListSkeleton(rows: 4),
        error: (e, _) => ErrorRetry(error: e, onRetry: () => ref.invalidate(_reviewsProvider(userId))),
        data: (d) {
          final items = (d['items'] as List).cast<Json>();
          final avg = ((d['rating'] as Json)['avg'] as num?)?.toDouble();
          final count = (d['rating'] as Json)['count'] as int;
          return ListView(padding: const EdgeInsets.all(S.screen), children: [
            if (avg != null)
              Row(children: [
                Text(avg.toStringAsFixed(1), style: T.h1.copyWith(fontSize: 44)),
                const SizedBox(width: S.s3),
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Stars(avg, size: 20), Text(l.reviewsCount(count), style: T.secondary)]),
              ]),
            const SizedBox(height: S.s4),
            if (items.isEmpty) EmptyState(icon: PhosphorIconsRegular.star, text: l.reviewsEmpty),
            for (final (i, x) in items.indexed)
              Padding(
                padding: const EdgeInsets.only(bottom: S.s3),
                child: FadeSlideIn(
                  index: i,
                  child: CardBox(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Stars((x['rating'] as int).toDouble(), size: 15),
                        const Spacer(),
                        Text(_short(context, DateTime.parse(x['createdAt'] as String).toLocal()), style: T.label),
                      ]),
                      if (x['text'] != null) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(x['text'] as String, style: T.body15)),
                      const SizedBox(height: S.s1),
                      Text(
                        '${(x['author'] as String).isEmpty ? l.chatNoName : x['author']} · ${x['asRenter'] == true ? l.reviewAsRenter(x['item'] as String) : l.reviewAsOwner(x['item'] as String)}',
                        style: T.label,
                      ),
                    ]),
                  ),
                ),
              ),
          ]);
        },
      ),
    );
  }
}

/// The latest two ratings on the item page, with a link to all of them.
final _previewProvider = FutureProvider.autoDispose.family<Json, String>((ref, id) => ref.watch(repoProvider).userReviews(id, limit: 2));

class ReviewsPreview extends ConsumerWidget {
  const ReviewsPreview({super.key, required this.userId, required this.firstName});
  final String userId, firstName;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final d = ref.watch(_previewProvider(userId)).value;
    final items = ((d?['items'] as List?) ?? const []).cast<Json>().take(2).toList();
    if (items.isEmpty) return const SizedBox.shrink();
    final count = ((d!['rating'] as Json)['count'] as int?) ?? items.length;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(child: Text(l.reviewsAbout(firstName), style: T.h3)),
            TextButton(onPressed: () => context.push('/reviews/$userId'), child: Text(l.reviewsSeeAll(count))),
          ],
        ),
        for (final x in items)
          Padding(
            padding: const EdgeInsets.only(top: S.s2),
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.all(S.s3),
              decoration: BoxDecoration(
                color: C.surface,
                borderRadius: BorderRadius.circular(R.input),
                border: Border.all(color: C.line),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Stars((x['rating'] as int).toDouble(), size: 14),
                      const SizedBox(width: S.s2),
                      Expanded(
                        child: Text(
                          (x['author'] as String).isEmpty ? l.chatNoName : x['author'] as String,
                          style: T.label.copyWith(color: C.ink, fontWeight: FontWeight.w600),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      Text(_short(context, DateTime.parse(x['createdAt'] as String).toLocal()), style: T.label),
                    ],
                  ),
                  if (x['text'] != null)
                    Padding(
                      padding: const EdgeInsets.only(top: S.s1),
                      child: Text(x['text'] as String, style: T.body15, maxLines: 3, overflow: TextOverflow.ellipsis),
                    ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

// ---------------------------------------------------------------- home: due back today


/// Active rentals that end today (or are late), for the home screen.
final returnsDueProvider = FutureProvider.autoDispose<List<RentalInfo>>((ref) async {
  if (!ref.watch(sessionProvider).signedIn) return const [];
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final items = ((await ref.watch(repoProvider).myRentals())['items'] as List).map((e) => RentalInfo.fromJson(e as Json));
  return items.where((r) => r.status == 'ACTIVE' && !r.end.isAfter(today)).toList();
});

class ReturnsDueCard extends ConsumerWidget {
  const ReturnsDueCard({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final due = ref.watch(returnsDueProvider).value ?? const <RentalInfo>[];
    if (due.isEmpty) return const SizedBox.shrink();
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    return Padding(
      padding: const EdgeInsets.fromLTRB(S.screen, S.s4, S.screen, 0),
      child: Column(children: [
        for (final r in due.take(2))
          Padding(
            padding: const EdgeInsets.only(bottom: S.s2),
            child: CardBox(
              onTap: r.chatId == null ? () => context.push('/rentals') : () => context.push('/chat/${r.chatId}'),
              child: Row(children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(color: r.end.isBefore(today) ? C.dangerSoft : C.warningSoft, borderRadius: BorderRadius.circular(R.input)),
                  child: Icon(PhosphorIconsRegular.clock, color: r.end.isBefore(today) ? C.danger : C.warning, size: 20),
                ),
                const SizedBox(width: S.s3),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(r.end.isBefore(today) ? l.dueLate(today.difference(r.end).inDays) : l.dueToday, style: T.label.copyWith(color: r.end.isBefore(today) ? C.danger : C.warning, fontWeight: FontWeight.w600)),
                    Text(r.isOwner ? l.dueOwner(r.otherName, r.listingTitle) : l.dueSeeker(r.listingTitle, r.otherName), style: T.strong, maxLines: 2, overflow: TextOverflow.ellipsis),
                  ]),
                ),
                const Icon(PhosphorIconsRegular.caretRight, size: 16, color: C.ink2),
              ]),
            ),
          ),
      ]),
    );
  }
}

// ---------------------------------------------------------------- my rentals

final _myRentalsProvider = FutureProvider.autoDispose<List<RentalInfo>>((ref) async => ((await ref.watch(repoProvider).myRentals())['items'] as List).map((e) => RentalInfo.fromJson(e as Json)).toList());

class MyRentalsScreen extends ConsumerWidget {
  const MyRentalsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final r = ref.watch(_myRentalsProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.myRentals)),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(_myRentalsProvider.future),
        child: r.when(
          loading: () => const ListSkeleton(rows: 4),
          error: (e, _) => ListView(children: [ErrorRetry(error: e, onRetry: () => ref.invalidate(_myRentalsProvider))]),
          data: (items) => items.isEmpty
              ? ListView(children: [EmptyState(icon: PhosphorIconsRegular.calendarBlank, text: l.myRentalsEmpty)])
              : ListView(padding: const EdgeInsets.only(bottom: S.s6), children: [
                  for (final x in items)
                    GestureDetector(
                      onTap: x.chatId == null ? null : () => context.push('/chat/${x.chatId}'),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Padding(padding: const EdgeInsets.fromLTRB(S.screen, S.s4, S.screen, 0), child: Text(x.listingTitle, style: T.h3)),
                        RentalCard(x, onChanged: () => ref.invalidate(_myRentalsProvider)),
                      ]),
                    ),
                ]),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- pickup point

/// The lister says where to collect the item; the renter sees it with a Maps
/// button. The server shows it only to these two people and wipes it when the
/// rental ends.
class PickupBox extends ConsumerWidget {
  const PickupBox(this.r, {super.key, required this.onChanged});
  final RentalInfo r;
  final VoidCallback onChanged;

  Future<void> _maps(BuildContext context) async {
    final uri = Uri.https('www.google.com', '/maps/search/', {'api': '1', 'query': '${r.pickupLat},${r.pickupLng}'});
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!ok && context.mounted) toast(context, L.of(context).somethingWrong);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final canSet = r.can['setPickup'] == true;
    final text = r.pickupText;
    if (text == null && !canSet) {
      return Padding(
        padding: const EdgeInsets.only(top: S.s3),
        child: Text(l.pickupWaiting(r.otherName), style: T.label),
      );
    }
    return Container(
      margin: const EdgeInsets.only(top: S.s3),
      padding: const EdgeInsets.all(S.s3),
      decoration: BoxDecoration(color: C.background, borderRadius: BorderRadius.circular(R.input)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(PhosphorIconsRegular.mapPin, size: 16, color: C.primary),
              const SizedBox(width: S.s1 + 2),
              Expanded(
                child: Text(
                  l.pickupTitle,
                  style: T.label.copyWith(color: C.ink, fontWeight: FontWeight.w600),
                ),
              ),
              if (canSet && text != null)
                InkWell(
                  borderRadius: BorderRadius.circular(R.chip),
                  onTap: () => showPickupSheet(context, ref, r).then((ok) => ok ? onChanged() : null),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: S.s2, vertical: 2),
                    child: Text(
                      l.edit,
                      style: T.label.copyWith(color: C.primary, fontWeight: FontWeight.w600),
                    ),
                  ),
                ),
            ],
          ),
          if (text != null) ...[
            const SizedBox(height: S.s1),
            Text(text, style: T.body15),
            if (r.pickupLat != null && r.pickupLng != null)
              Padding(
                padding: const EdgeInsets.only(top: S.s2),
                child: Btn(l.pickupOpenMaps, kind: BtnKind.secondary, dense: true, full: false, icon: PhosphorIconsRegular.arrowRight, iconAfter: true, onPressed: () => _maps(context)),
              ),
            if (canSet)
              Padding(
                padding: const EdgeInsets.only(top: S.s1),
                child: Text(l.pickupOnlyYouTwo(r.otherName), style: T.label),
              ),
          ] else ...[
            const SizedBox(height: S.s1),
            Text(l.pickupAskOwner(r.otherName), style: T.secondary),
            const SizedBox(height: S.s2),
            Btn(l.pickupShare, kind: BtnKind.secondary, icon: PhosphorIconsRegular.mapPin, onPressed: () => showPickupSheet(context, ref, r).then((ok) => ok ? onChanged() : null)),
          ],
        ],
      ),
    );
  }
}

Future<bool> showPickupSheet(BuildContext context, WidgetRef ref, RentalInfo r) async =>
    await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (_) => _PickupSheet(r)) == true;

class _PickupSheet extends ConsumerStatefulWidget {
  const _PickupSheet(this.r);
  final RentalInfo r;
  @override
  ConsumerState<_PickupSheet> createState() => _PickupSheetState();
}

class _PickupSheetState extends ConsumerState<_PickupSheet> {
  late final _text = TextEditingController(text: widget.r.pickupText ?? '');
  late double? _lat = widget.r.pickupLat, _lng = widget.r.pickupLng;
  bool _busy = false, _locating = false;
  String? _error;

  Future<void> _here() async {
    final l = L.of(context);
    setState(() => _locating = true);
    try {
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.whileInUse || perm == LocationPermission.always) {
        final p = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 10)),
        );
        setState(() {
          _lat = p.latitude;
          _lng = p.longitude;
        });
      } else if (mounted) {
        toast(context, l.pickupLocationOff);
      }
    } catch (_) {
      if (mounted) toast(context, l.pickupLocationOff);
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _save() async {
    final l = L.of(context);
    final t = _text.text.trim();
    if (t.length < 3) return setState(() => _error = l.pickupTooShort);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(repoProvider).setPickup(widget.r.id, t, lat: _lat, lng: _lng);
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      setState(() => _error = errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _remove() async {
    final l = L.of(context);
    setState(() => _busy = true);
    try {
      await ref.read(repoProvider).clearPickup(widget.r.id);
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      setState(() => _error = errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final pinned = _lat != null && _lng != null;
    return Padding(
      padding: EdgeInsets.fromLTRB(S.screen, 0, S.screen, MediaQuery.viewInsetsOf(context).bottom + S.screen),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(l.pickupTitle, style: T.h2),
          const SizedBox(height: S.s1),
          Text(l.pickupSheetBody(widget.r.otherName), style: T.secondary),
          const SizedBox(height: S.s4),
          TextField(
            controller: _text,
            maxLength: 200,
            maxLines: 3,
            minLines: 2,
            decoration: InputDecoration(hintText: l.pickupHint, counterText: ''),
          ),
          const SizedBox(height: S.s3),
          Row(
            children: [
              Icon(pinned ? PhosphorIconsFill.checkCircle : PhosphorIconsRegular.crosshair, size: 18, color: pinned ? C.success : C.ink2),
              const SizedBox(width: S.s2),
              Expanded(child: Text(pinned ? l.pickupPinned : l.pickupNoPin, style: T.secondary)),
              if (pinned)
                TextButton(onPressed: () => setState(() => _lat = _lng = null), child: Text(l.remove))
              else
                TextButton(onPressed: _locating ? null : _here, child: Text(_locating ? l.pickupLocating : l.pickupUseHere)),
            ],
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: S.s1),
              child: Text(_error!, style: T.secondary.copyWith(color: C.danger)),
            ),
          const SizedBox(height: S.s3),
          Btn(l.pickupSave, loading: _busy, onPressed: _save),
          if (widget.r.pickupText != null) Btn(l.pickupRemove, kind: BtnKind.text, onPressed: _busy ? null : _remove),
        ],
      ),
    );
  }
}
