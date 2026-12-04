import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../core/format.dart';
import '../data/models.dart';
import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/icons.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import '../widgets/item_card.dart';
import '../widgets/motion.dart';
import '../widgets/sign_in_sheet.dart';

// Recently viewed, similar items, "usually replies within", and search alerts.

// ---------------------------------------------------------------- recently viewed

const _recentKey = 'recent_items';

/// Guests keep the last 20 item ids on the phone. Signed-in people use the server.
Future<void> rememberViewed(WidgetRef ref, String id) async {
  if (ref.read(sessionProvider).signedIn) return;
  final store = ref.read(storeProvider);
  final ids = [id, ...(await store.readList(_recentKey)).where((x) => x != id)].take(20).toList();
  await store.writeList(_recentKey, ids);
}

final recentlyViewedProvider = FutureProvider.autoDispose<List<ListingCard>>((ref) async {
  final repo = ref.watch(repoProvider);
  if (ref.watch(sessionProvider).signedIn) return repo.recentlyViewed();
  return repo.cards(await ref.read(storeProvider).readList(_recentKey));
});

Future<void> clearRecentlyViewed(WidgetRef ref) async {
  if (ref.read(sessionProvider).signedIn) {
    await ref.read(repoProvider).clearRecentlyViewed();
  } else {
    await ref.read(storeProvider).writeList(_recentKey, const []);
  }
  ref.invalidate(recentlyViewedProvider);
}

/// A row of small cards with a title; nothing at all when [items] is empty.
class CardRow extends StatelessWidget {
  const CardRow({super.key, required this.title, required this.items, this.trailing, this.padTitle = true});
  final String title;
  final List<ListingCard> items;
  final Widget? trailing;
  final bool padTitle;
  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      if (padTitle) SectionTitle(title, trailing: trailing) else Padding(padding: const EdgeInsets.only(bottom: S.s3), child: Row(children: [Expanded(child: Text(title, style: T.h3)), ?trailing])),
      SizedBox(
        // Photo and padding are fixed; the text part grows with the phone's font size.
        height: 120 + MediaQuery.textScalerOf(context).scale(100),
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          padding: EdgeInsets.symmetric(horizontal: padTitle ? S.screen : 0),
          itemCount: items.length,
          separatorBuilder: (_, _) => const SizedBox(width: S.s1),
          itemBuilder: (_, i) => FadeSlideIn(index: i, child: MiniCard(items[i])),
        ),
      ),
    ]);
  }
}

class RecentlyViewedRow extends ConsumerWidget {
  const RecentlyViewedRow({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final items = ref.watch(recentlyViewedProvider).value ?? const <ListingCard>[];
    return CardRow(
      title: l.recentTitle,
      items: items,
      trailing: TextButton(onPressed: () => clearRecentlyViewed(ref), child: Text(l.clear)),
    );
  }
}

// ---------------------------------------------------------------- similar

final similarProvider = FutureProvider.autoDispose.family<List<ListingCard>, String>((ref, id) => ref.watch(repoProvider).similar(id));

class SimilarRow extends ConsumerWidget {
  const SimilarRow({super.key, required this.listingId, this.inset = false});
  final String listingId;
  /// Inside a padded page (item page) instead of edge to edge.
  final bool inset;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final items = ref.watch(similarProvider(listingId)).value ?? const <ListingCard>[];
    return CardRow(title: l.similarTitle, items: items, padTitle: !inset);
  }
}

// ---------------------------------------------------------------- reply time

class ReplyLine extends StatelessWidget {
  const ReplyLine(this.badge, {super.key});
  final ReplyBadge? badge;
  @override
  Widget build(BuildContext context) {
    final b = badge;
    if (b == null) return const SizedBox.shrink();
    final l = L.of(context);
    final text = switch (b.within) { '10m' => l.reply10m, '1h' => l.reply1h, 'few_hours' => l.replyFewHours, _ => l.replyDay };
    return Row(mainAxisSize: MainAxisSize.min, children: [
      const Icon(PhosphorIconsRegular.clock, size: 14, color: C.accent),
      const SizedBox(width: 4),
      Flexible(child: Text(text, style: T.label.copyWith(color: C.accentDark), overflow: TextOverflow.ellipsis)),
    ]);
  }
}

// ---------------------------------------------------------------- search alerts

/// What the alert is about, in one line: "Camera · under ₹500/day · verified".
String alertSummary(L l, {String? query, String? category, int? maxPaise, String? period, bool verified = false}) => [
      if (query != null && query.isNotEmpty) '“$query”',
      ?category,
      if (maxPaise != null) l.alertUpTo('${rupees(maxPaise)}${switch (period) { 'week' => l.perWeek, 'month' => l.perMonth, _ => l.perDay }}'),
      if (verified) l.alertVerified,
    ].join(' · ');

/// Asks to save the current search as an alert. Returns true when saved.
Future<bool> showAlertSheet(BuildContext context, WidgetRef ref, {required String? query, required String? categoryId, required int? max, required String? period, required bool verified}) async {
  final l = L.of(context);
  if (!ref.read(sessionProvider).signedIn) {
    await showSignInSheet(context);
    return false;
  }
  final q = query?.trim();
  if ((q == null || q.isEmpty) && categoryId == null) {
    toast(context, l.alertNeedFilter);
    return false;
  }
  final ok = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    builder: (_) => _AlertSheet(query: q, categoryId: categoryId, max: max, period: period, verified: verified),
  );
  return ok == true;
}

class _AlertSheet extends ConsumerStatefulWidget {
  const _AlertSheet({required this.query, required this.categoryId, required this.max, required this.period, required this.verified});
  final String? query, categoryId, period;
  final int? max;
  final bool verified;
  @override
  ConsumerState<_AlertSheet> createState() => _AlertSheetState();
}

class _AlertSheetState extends ConsumerState<_AlertSheet> {
  late bool _verified = widget.verified;
  bool _busy = false;
  String? _error;

  Future<void> _save() async {
    final l = L.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(repoProvider).createAlert({
        'city': ref.read(currentCityIdProvider),
        'category': ?widget.categoryId,
        if (widget.query != null && widget.query!.isNotEmpty) 'q': widget.query,
        'max': ?widget.max,
        if (widget.max != null) 'period': widget.period ?? 'day',
        if (_verified) 'verified': true,
      });
      ref.invalidate(myAlertsProvider);
      if (!mounted) return;
      toast(context, l.alertSaved);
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
    final hindi = ref.watch(hindiProvider);
    final cat = (ref.watch(categoriesProvider).value ?? const <Category>[]).where((c) => c.id == widget.categoryId).firstOrNull;
    final city = (ref.watch(citiesProvider).value ?? const <City>[]).where((c) => c.id == ref.watch(currentCityIdProvider)).firstOrNull;
    return Padding(
      padding: EdgeInsets.fromLTRB(S.screen, 0, S.screen, MediaQuery.viewInsetsOf(context).bottom + S.screen),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(l.alertTitle, style: T.h2),
        const SizedBox(height: S.s1),
        Text(l.alertBody(city?.label(hindi) ?? ''), style: T.secondary),
        const SizedBox(height: S.s4),
        CardBox(
          child: Row(children: [
            const Icon(PhosphorIconsRegular.bellSimple, color: C.primary),
            const SizedBox(width: S.s3),
            Expanded(child: Text(alertSummary(l, query: widget.query, category: cat?.label(hindi), maxPaise: widget.max == null ? null : widget.max! * 100, period: widget.period), style: T.strong)),
          ]),
        ),
        const SizedBox(height: S.s2),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          value: _verified,
          onChanged: (v) => setState(() => _verified = v),
          title: Text(l.alertVerifiedOnly, style: T.body15),
        ),
        if (_error != null) Padding(padding: const EdgeInsets.only(bottom: S.s2), child: Text(_error!, style: T.secondary.copyWith(color: C.danger))),
        Btn(l.alertSave, loading: _busy, icon: PhosphorIconsRegular.bellSimple, onPressed: _save),
      ]),
    );
  }
}

/// The strip under search results: "Didn't find it? Tell me when one is listed".
class AlertStrip extends StatelessWidget {
  const AlertStrip({super.key, required this.onTap, this.empty = false});
  final VoidCallback onTap;
  final bool empty;
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return CardBox(
      onTap: onTap,
      child: Row(children: [
        Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(color: C.primarySoft, borderRadius: BorderRadius.circular(R.input)),
          child: const Icon(PhosphorIconsRegular.bellSimple, color: C.primary, size: 20),
        ),
        const SizedBox(width: S.s3),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(empty ? l.alertStripEmpty : l.alertStrip, style: T.strong),
            Text(l.alertStripSub, style: T.label),
          ]),
        ),
        const Icon(PhosphorIconsRegular.caretRight, size: 16, color: C.ink2),
      ]),
    );
  }
}

final myAlertsProvider = FutureProvider.autoDispose<List<SearchAlert>>((ref) => ref.watch(repoProvider).myAlerts());

class MyAlertsScreen extends ConsumerWidget {
  const MyAlertsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final hindi = ref.watch(hindiProvider);
    final locale = Localizations.localeOf(context).languageCode;
    final a = ref.watch(myAlertsProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.alertsTitle)),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(myAlertsProvider.future),
        child: a.when(
          loading: () => const ListSkeleton(rows: 3),
          error: (e, _) => ListView(children: [ErrorRetry(error: e, onRetry: () => ref.invalidate(myAlertsProvider))]),
          data: (items) => items.isEmpty
              ? ListView(children: [
                  EmptyState(icon: PhosphorIconsRegular.bellSimple, text: l.alertsEmpty, action: l.alertsSearch, onAction: () => context.go('/search')),
                ])
              : ListView(padding: const EdgeInsets.all(S.screen), children: [
                  Text(l.alertsHelp, style: T.secondary),
                  const SizedBox(height: S.s3),
                  for (final (i, x) in items.indexed)
                    Padding(
                      padding: const EdgeInsets.only(bottom: S.s3),
                      child: FadeSlideIn(
                        index: i,
                        child: CardBox(
                          padding: const EdgeInsets.fromLTRB(S.s4, S.s3, S.s1, S.s3),
                          child: Row(children: [
                            Expanded(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text(
                                  alertSummary(l, query: x.query, category: hindi ? (x.categoryNameHi ?? x.categoryName) : x.categoryName, maxPaise: x.maxPaise, period: x.period, verified: x.verified),
                                  style: T.strong,
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${x.cityName} · ${x.matches == 0 ? l.alertNoMatches : l.alertMatches(x.matches)} · ${l.alertUntil(DateFormat('d MMM', locale).format(x.expiresAt))}',
                                  style: T.label,
                                ),
                              ]),
                            ),
                            IconButton(
                              tooltip: l.delete,
                              icon: const Icon(PhosphorIconsRegular.trash, color: C.ink2),
                              onPressed: () async {
                                try {
                                  await ref.read(repoProvider).deleteAlert(x.id);
                                  ref.invalidate(myAlertsProvider);
                                  if (context.mounted) toast(context, l.alertDeleted);
                                } catch (e) {
                                  if (context.mounted) toast(context, errorText(l, e));
                                }
                              },
                            ),
                          ]),
                        ),
                      ),
                    ),
                ]),
        ),
      ),
    );
  }
}
