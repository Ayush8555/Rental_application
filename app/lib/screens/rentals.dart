import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import '../core/format.dart';
import '../data/models.dart';
import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/icons.dart';
import '../theme/tokens.dart';
import '../widgets/celebrate.dart';
import '../widgets/common.dart';
import '../widgets/motion.dart';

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
        myRating = (j['myReview'] as Json?)?['rating'] as int?,
        theirRating = (j['theirReview'] as Json?)?['rating'] as int?,
        can = (j['can'] as Json).map((k, v) => MapEntry(k, v == true));
  final String id, role, listingId, listingTitle, otherName, status;
  final String? chatId, note, handoverNote, returnNote;
  final DateTime start, end;
  final int days, rentPaise, depositPaise;
  final List<String> handoverPhotos, returnPhotos;
  final int? myRating, theirRating;
  final Map<String, bool> can;
  bool get open => status == 'PROPOSED' || status == 'CONFIRMED' || status == 'ACTIVE' || (status == 'RETURNED' && can['review'] == true);
}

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
      if (action == 'confirm') await celebrate(context, level: Cheer.medium, title: l.rentConfirmedToast, body: _range(context, widget.r.start, widget.r.end));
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
      if (r.can['confirm'] == true) Expanded(child: Btn(l.rentConfirm, loading: _busy, onPressed: () => _do('confirm'))),
      if (r.can['decline'] == true) Expanded(child: Btn(l.rentDecline, kind: BtnKind.secondary, onPressed: _busy ? null : () => _do('decline'))),
      if (r.can['handover'] == true) Expanded(child: Btn(l.rentHandover, icon: PhosphorIconsRegular.camera, onPressed: () => showStepSheet(context, ref, r, returned: false).then((ok) => ok ? widget.onChanged() : null))),
      if (r.can['markReturned'] == true) Expanded(child: Btn(l.rentMarkReturned, icon: PhosphorIconsRegular.camera, onPressed: () => showStepSheet(context, ref, r, returned: true).then((ok) => ok ? widget.onChanged() : null))),
      if (r.can['review'] == true) Expanded(child: Btn(l.rentRate(r.otherName), kind: BtnKind.primary, icon: PhosphorIconsFill.star, onPressed: () => showReviewSheet(context, ref, r).then((ok) => ok ? widget.onChanged() : null))),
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
            if (r.can['cancel'] == true)
              PopupMenuButton<String>(
                tooltip: l.more,
                onSelected: (_) => _do('cancel'),
                itemBuilder: (_) => [PopupMenuItem(value: 'cancel', child: Text(l.rentCancel, style: const TextStyle(color: C.danger)))],
              ),
          ]),
          const SizedBox(height: S.s2),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: S.s2 + 2, vertical: 3),
            decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(R.pill)),
            child: Text(label, style: T.label.copyWith(color: fg, fontWeight: FontWeight.w600)),
          ),
          if (r.note != null) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(r.note!, style: T.secondary)),
          if (r.handoverPhotos.isNotEmpty || r.handoverNote != null) _Proof(l.rentHandedNote, r.handoverNote, r.handoverPhotos),
          if (r.returnPhotos.isNotEmpty || r.returnNote != null) _Proof(l.rentReturnedNote, r.returnNote, r.returnPhotos),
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
  const _Proof(this.title, this.note, this.photos);
  final String title;
  final String? note;
  final List<String> photos;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: S.s2),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: T.label.copyWith(fontWeight: FontWeight.w600)),
          if (note != null) Text(note!, style: T.secondary),
          if (photos.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: S.s1),
              child: Row(children: [for (final p in photos) Padding(padding: const EdgeInsets.only(right: S.s2), child: SizedBox(width: 56, child: Photo(p, ratio: 1)))]),
            ),
        ]),
      );
}

// ---------------------------------------------------------------- sheets

Future<bool> showProposeSheet(BuildContext context, WidgetRef ref, String chatId, String seekerName, {DateTime? start, DateTime? end}) async {
  // Starts with the dates the seeker asked for, when they asked from the item page.
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final initial = start != null && end != null && !start.isBefore(today) ? DateTimeRange(start: start, end: end) : null;
  final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (_) => _ProposeSheet(chatId: chatId, seekerName: seekerName, initial: initial));
  return ok == true;
}

class _ProposeSheet extends ConsumerStatefulWidget {
  const _ProposeSheet({required this.chatId, required this.seekerName, this.initial});
  final String chatId, seekerName;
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
    final r = await showDateRangePicker(context: context, firstDate: today, lastDate: today.add(const Duration(days: 180)), initialDateRange: _range);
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

/// Handover (returned = false) or return (returned = true): note and up to 4 photos.
Future<bool> showStepSheet(BuildContext context, WidgetRef ref, RentalInfo r, {required bool returned}) async {
  final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (_) => _StepSheet(r: r, returned: returned));
  return ok == true;
}

class _StepSheet extends ConsumerStatefulWidget {
  const _StepSheet({required this.r, required this.returned});
  final RentalInfo r;
  final bool returned;
  @override
  ConsumerState<_StepSheet> createState() => _StepSheetState();
}

class _StepSheetState extends ConsumerState<_StepSheet> {
  final _note = TextEditingController();
  final _photos = <({Uint8List bytes, String? id})>[];
  bool _busy = false;
  String? _error;

  Future<void> _add() async {
    final x = await ImagePicker().pickImage(source: ImageSource.camera, maxWidth: 1600, imageQuality: 85);
    if (x == null) return;
    final bytes = await x.readAsBytes();
    setState(() => _photos.add((bytes: bytes, id: null)));
  }

  Future<void> _save() async {
    final l = L.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final repo = ref.read(repoProvider);
      final ids = <String>[];
      for (final p in _photos) {
        ids.add(p.id ?? await repo.upload('handover', p.bytes, 'image/jpeg'));
      }
      await repo.rentalAction(widget.r.id, widget.returned ? 'return' : 'handover', {'photoIds': ids, if (_note.text.trim().isNotEmpty) 'note': _note.text.trim()});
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
          Text(widget.returned ? l.rentReturnTitle : l.rentHandoverTitle, style: T.h2),
          const SizedBox(height: S.s1),
          Text(l.rentPhotosHelp(widget.r.otherName), style: T.secondary),
          const SizedBox(height: S.s3),
          Text(l.rentPhotos, style: T.label.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: S.s2),
          Wrap(spacing: S.s2, runSpacing: S.s2, children: [
            for (final (i, p) in _photos.indexed)
              Stack(clipBehavior: Clip.none, children: [
                ClipRRect(borderRadius: BorderRadius.circular(R.input), child: Image.memory(p.bytes, width: 72, height: 72, fit: BoxFit.cover)),
                Positioned(
                  right: -6,
                  top: -6,
                  child: IconButton.filled(
                    iconSize: 14,
                    constraints: const BoxConstraints(minWidth: 26, minHeight: 26),
                    style: IconButton.styleFrom(backgroundColor: C.ink),
                    onPressed: () => setState(() => _photos.removeAt(i)),
                    icon: const Icon(PhosphorIconsBold.x, color: C.surface),
                  ),
                ),
              ]),
            if (_photos.length < 4)
              Pressable(
                onTap: _add,
                child: InkWell(
                  onTap: _add,
                  borderRadius: BorderRadius.circular(R.input),
                  child: Container(
                    width: 72,
                    height: 72,
                    decoration: BoxDecoration(color: C.primarySoft, borderRadius: BorderRadius.circular(R.input), border: Border.all(color: C.primary.withValues(alpha: 0.3))),
                    child: const Icon(PhosphorIconsRegular.camera, color: C.primary),
                  ),
                ),
              ),
          ]),
          const SizedBox(height: S.s3),
          TextField(controller: _note, maxLength: 300, maxLines: 2, decoration: InputDecoration(labelText: l.rentNote, hintText: l.rentConditionHint, counterText: '')),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: S.s2), child: Text(_error!, style: T.secondary.copyWith(color: C.danger))),
          const SizedBox(height: S.s4),
          Btn(l.rentDone, loading: _busy, onPressed: _save),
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

// ---------------------------------------------------------------- booked dates on the item page

final bookedProvider = FutureProvider.autoDispose.family<List<({String start, String end})>, String>((ref, id) => ref.watch(repoProvider).booked(id));

class BookedDates extends ConsumerWidget {
  const BookedDates({super.key, required this.listingId});
  final String listingId;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final b = ref.watch(bookedProvider(listingId)).value;
    if (b == null) return const SizedBox.shrink();
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(l.bookedTitle, style: T.h3),
      const SizedBox(height: S.s2),
      if (b.isEmpty)
        Row(children: [const Icon(PhosphorIconsRegular.calendarBlank, size: 18, color: C.primary), const SizedBox(width: S.s2), Text(l.bookedNone, style: T.secondary)])
      else
        Wrap(spacing: S.s2, runSpacing: S.s2, children: [
          for (final x in b)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: S.s3, vertical: S.s1 + 2),
              decoration: BoxDecoration(color: C.neutralSoft, borderRadius: BorderRadius.circular(R.pill)),
              child: Text(_range(context, DateTime.parse(x.start), DateTime.parse(x.end)), style: T.label.copyWith(color: C.ink, fontWeight: FontWeight.w600)),
            ),
        ]),
    ]);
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

