import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../data/models.dart';
import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/icons.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

// Availability: a month calendar on the item page, closed days for the lister,
// and the rule both date pickers use so nobody picks a day that is taken.

typedef Busy = ({String start, String end, String kind});

final bookedProvider = FutureProvider.autoDispose.family<List<Busy>, String>((ref, id) => ref.watch(repoProvider).booked(id));

DateTime _d(String ymd) {
  final p = ymd.split('-').map(int.parse).toList();
  return DateTime(p[0], p[1], p[2]);
}

DateTime _day(DateTime t) => DateTime(t.year, t.month, t.day);
String ymd(DateTime d) => '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

/// Every taken day, with why: BOOKED or CLOSED.
Map<DateTime, String> busyDays(List<Busy> items) {
  final out = <DateTime, String>{};
  for (final b in items) {
    final end = _d(b.end);
    for (var d = _d(b.start); !d.isAfter(end); d = DateTime(d.year, d.month, d.day + 1)) {
      out[d] = out[d] == 'BOOKED' ? 'BOOKED' : b.kind;
    }
  }
  return out;
}

/// For [showDateRangePicker]: taken days cannot be picked, and once a start is
/// picked the end cannot jump over a taken day.
SelectableDayForRangePredicate rangeRule(Map<DateTime, String> busy) => (day, start, end) {
  final d = _day(day);
  if (busy.containsKey(d)) return false;
  if (start != null && end == null && d.isAfter(_day(start))) {
    for (var x = DateTime(start.year, start.month, start.day + 1); x.isBefore(d); x = DateTime(x.year, x.month, x.day + 1)) {
      if (busy.containsKey(x)) return false;
    }
  }
  return true;
};

/// A free range that starts on [from] and lasts [days], or null if a taken day is inside it.
bool rangeFree(Map<DateTime, String> busy, DateTime from, int days) {
  for (var i = 0; i < days; i++) {
    if (busy.containsKey(DateTime(from.year, from.month, from.day + i))) return false;
  }
  return true;
}

// ---------------------------------------------------------------- month calendar

class AvailabilityCalendar extends StatefulWidget {
  const AvailabilityCalendar({super.key, required this.busy, this.months = 6});
  final Map<DateTime, String> busy;
  final int months;
  @override
  State<AvailabilityCalendar> createState() => _AvailabilityCalendarState();
}

class _AvailabilityCalendarState extends State<AvailabilityCalendar> {
  int _page = 0;

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final today = _day(DateTime.now());
    final month = DateTime(today.year, today.month + _page);
    final first = DateTime(month.year, month.month);
    final daysIn = DateTime(month.year, month.month + 1, 0).day;
    final lead = first.weekday - 1; // weeks start on Monday
    // Short weekday names from intl, Monday first.
    final names = [for (var i = 0; i < 7; i++) DateFormat.E(lang).format(DateTime(2024, 1, 1 + i)).characters.first];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(child: Text(DateFormat.yMMMM(lang).format(month), style: T.strong)),
            IconButton(tooltip: l.calPrev, onPressed: _page == 0 ? null : () => setState(() => _page--), icon: const Icon(PhosphorIconsRegular.caretLeft, size: 18)),
            IconButton(tooltip: l.calNext, onPressed: _page >= widget.months - 1 ? null : () => setState(() => _page++), icon: const Icon(PhosphorIconsRegular.caretRight, size: 18)),
          ],
        ),
        const SizedBox(height: S.s1),
        Row(
          children: [
            for (final n in names)
              Expanded(
                child: Center(child: Text(n, style: T.label)),
              ),
          ],
        ),
        const SizedBox(height: S.s1),
        GridView.count(
          crossAxisCount: 7,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 3,
          crossAxisSpacing: 3,
          children: [
            for (var i = 0; i < lead; i++) const SizedBox.shrink(),
            for (var n = 1; n <= daysIn; n++) _Day(DateTime(month.year, month.month, n), today: today, kind: widget.busy[DateTime(month.year, month.month, n)]),
          ],
        ),
        const SizedBox(height: S.s2),
        Wrap(
          spacing: S.s4,
          runSpacing: S.s1,
          children: [
            _Key(color: C.primarySoft, ink: C.primary, text: l.calBooked),
            _Key(color: C.neutralSoft, ink: C.disabledText, text: l.calClosed),
            _Key(color: C.surface, ink: C.ink, text: l.calFree, border: true),
          ],
        ),
      ],
    );
  }
}

class _Day extends StatelessWidget {
  const _Day(this.d, {required this.today, this.kind});
  final DateTime d, today;
  final String? kind;
  @override
  Widget build(BuildContext context) {
    final past = d.isBefore(today);
    final (bg, fg) = switch (kind) {
      'BOOKED' => (C.primarySoft, C.primary),
      'CLOSED' => (C.neutralSoft, C.disabledText),
      _ => (C.surface, past ? C.disabledText : C.ink),
    };
    return Semantics(
      label: '${d.day}',
      child: Container(
        decoration: BoxDecoration(
          color: past && kind == null ? Colors.transparent : bg,
          borderRadius: BorderRadius.circular(R.chip - 4),
          border: d == today ? Border.all(color: C.primary, width: 1.4) : null,
        ),
        alignment: Alignment.center,
        child: Text(
          '${d.day}',
          style: T.label.copyWith(color: fg, fontWeight: kind == null ? FontWeight.w500 : FontWeight.w700, decoration: kind == 'CLOSED' ? TextDecoration.lineThrough : null, decorationColor: fg),
        ),
      ),
    );
  }
}

class _Key extends StatelessWidget {
  const _Key({required this.color, required this.ink, required this.text, this.border = false});
  final Color color, ink;
  final String text;
  final bool border;
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 12,
        height: 12,
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(3),
          border: border ? Border.all(color: C.line) : null,
        ),
      ),
      const SizedBox(width: S.s1 + 2),
      Text(text, style: T.label.copyWith(color: C.ink2)),
    ],
  );
}

/// The calendar block on the item page.
class ItemCalendar extends ConsumerWidget {
  const ItemCalendar({super.key, required this.listingId});
  final String listingId;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final b = ref.watch(bookedProvider(listingId)).value;
    if (b == null) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(l.calTitle, style: T.h3),
        if (b.isEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Text(l.bookedNone, style: T.secondary),
          ),
        const SizedBox(height: S.s2),
        AvailabilityCalendar(busy: busyDays(b)),
      ],
    );
  }
}

// ---------------------------------------------------------------- lister: close and open days

final _closedProvider = FutureProvider.autoDispose.family<List<Json>, String>((ref, id) async => ((await ref.watch(repoProvider).closedDays(id))['items'] as List).cast<Json>());

class AvailabilityScreen extends ConsumerStatefulWidget {
  const AvailabilityScreen({super.key, required this.listingId, this.title});
  final String listingId;
  final String? title;
  @override
  ConsumerState<AvailabilityScreen> createState() => _AvailabilityScreenState();
}

class _AvailabilityScreenState extends ConsumerState<AvailabilityScreen> {
  bool _busy = false;

  void _reload() {
    ref.invalidate(bookedProvider(widget.listingId));
    ref.invalidate(_closedProvider(widget.listingId));
  }

  Future<void> _close() async {
    final l = L.of(context);
    final taken = busyDays(ref.read(bookedProvider(widget.listingId)).value ?? const []);
    final today = _day(DateTime.now());
    final r = await showDateRangePicker(
      context: context,
      firstDate: today,
      lastDate: today.add(const Duration(days: 180)),
      helpText: l.calCloseHelp,
      saveText: l.calCloseSave,
      selectableDayPredicate: rangeRule(taken),
    );
    if (r == null || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(repoProvider).closeDays(widget.listingId, ymd(r.start), ymd(r.end));
      unawaited(HapticFeedback.lightImpact());
      if (mounted) toast(context, l.calClosedToast);
      _reload();
    } catch (e) {
      if (mounted) toast(context, errorText(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _open(Json b) async {
    final l = L.of(context);
    try {
      await ref.read(repoProvider).openDays(widget.listingId, b['id'] as String);
      if (mounted) toast(context, l.calOpenedToast);
      _reload();
    } catch (e) {
      if (mounted) toast(context, errorText(l, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final booked = ref.watch(bookedProvider(widget.listingId));
    final closed = ref.watch(_closedProvider(widget.listingId));
    String range(Json b) {
      final a = _d(b['startDate'] as String), z = _d(b['endDate'] as String);
      final f = DateFormat('d MMM', lang);
      return a == z ? f.format(a) : '${f.format(a)} – ${f.format(z)}';
    }

    return Scaffold(
      appBar: AppBar(title: Text(l.calManage)),
      body: booked.when(
        loading: () => const ListSkeleton(rows: 3),
        error: (e, _) => ErrorRetry(error: e, onRetry: _reload),
        data: (b) => ListView(
          padding: const EdgeInsets.all(S.screen),
          children: [
            if (widget.title != null)
              Padding(
                padding: const EdgeInsets.only(bottom: S.s1),
                child: Text(widget.title!, style: T.strong, maxLines: 1, overflow: TextOverflow.ellipsis),
              ),
            Text(l.calManageBody, style: T.secondary),
            const SizedBox(height: S.s4),
            CardBox(child: AvailabilityCalendar(busy: busyDays(b))),
            const SizedBox(height: S.s4),
            Btn(l.calCloseDays, icon: PhosphorIconsRegular.calendarBlank, loading: _busy, onPressed: _close),
            const SizedBox(height: S.s5),
            Text(l.calClosedList, style: T.h3),
            const SizedBox(height: S.s2),
            ...switch (closed) {
              AsyncData(:final value) when value.isEmpty => [Text(l.calClosedNone, style: T.secondary)],
              AsyncData(:final value) => [
                for (final x in value)
                  Container(
                    margin: const EdgeInsets.only(bottom: S.s2),
                    padding: const EdgeInsets.fromLTRB(S.s3, S.s1, S.s1, S.s1),
                    decoration: BoxDecoration(
                      color: C.surface,
                      borderRadius: BorderRadius.circular(R.input),
                      border: Border.all(color: C.line),
                    ),
                    child: Row(
                      children: [
                        const Icon(PhosphorIconsRegular.calendarBlank, size: 18, color: C.ink2),
                        const SizedBox(width: S.s2),
                        Expanded(child: Text(range(x), style: T.strong)),
                        TextButton(onPressed: () => _open(x), child: Text(l.calOpenAgain)),
                      ],
                    ),
                  ),
              ],
              AsyncError() => [Text(l.somethingWrong, style: T.secondary)],
              _ => [const SizedBox(height: 40)],
            },
          ],
        ),
      ),
    );
  }
}
