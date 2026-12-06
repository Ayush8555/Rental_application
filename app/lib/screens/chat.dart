import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../chat/chat_data.dart';
import '../core/format.dart';
import 'browse.dart' show showReportSheet;
import 'rentals.dart';
import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/icons.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import '../widgets/motion.dart';

String _initials(String n) {
  final p = n.trim().split(RegExp(r'\s+')).where((x) => x.isNotEmpty).toList();
  return p.isEmpty ? '?' : p.take(2).map((x) => x.characters.first.toUpperCase()).join();
}

String _clock(BuildContext context, DateTime t) => DateFormat.jm(Localizations.localeOf(context).languageCode).format(t);

String _when(BuildContext context, L l, DateTime t) {
  final now = DateTime.now();
  final d = DateTime(t.year, t.month, t.day);
  final today = DateTime(now.year, now.month, now.day);
  if (d == today) return _clock(context, t);
  if (today.difference(d).inDays == 1) return l.chatYesterday;
  return DateFormat('d MMM', Localizations.localeOf(context).languageCode).format(t);
}

class _Avatar extends StatelessWidget {
  const _Avatar(this.name, {this.size = 48, this.thumb});
  final String name;
  final double size;
  final String? thumb;
  @override
  Widget build(BuildContext context) => SizedBox(
        width: size + 6,
        height: size + 6,
        child: Stack(clipBehavior: Clip.none, children: [
          CircleAvatar(radius: size / 2, backgroundColor: C.primarySoft, child: Text(_initials(name), style: T.strong.copyWith(color: C.primary, fontSize: size * 0.34))),
          // The item they are talking about, as a small badge.
          if (thumb != null)
            Positioned(
              right: 0,
              bottom: 0,
              child: Container(
                width: size * 0.48,
                height: size * 0.48,
                decoration: BoxDecoration(borderRadius: BorderRadius.circular(6), border: Border.all(color: C.surface, width: 2)),
                child: Photo(thumb, ratio: 1, radius: 5),
              ),
            ),
        ]),
      );
}

// ---------------------------------------------------------------- inbox

class ChatsScreen extends ConsumerWidget {
  const ChatsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final chats = ref.watch(chatsProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.chatsTitle)),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(chatsProvider.future),
        child: chats.when(
          loading: () => const ListSkeleton(rows: 6),
          error: (e, _) => ListView(children: [ErrorRetry(error: e, onRetry: () => ref.invalidate(chatsProvider))]),
          data: (d) => d.items.isEmpty
              ? ListView(children: [EmptyState(icon: PhosphorIconsRegular.chatsCircle, text: l.chatsEmpty)])
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(S.screen, S.s1, S.screen, S.s6),
                  itemCount: d.items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: S.s2),
                  itemBuilder: (_, i) => FadeSlideIn(index: i, child: _ChatRow(d.items[i])),
                ),
        ),
      ),
    );
  }
}

class _ChatRow extends StatelessWidget {
  const _ChatRow(this.c);
  final ChatSummary c;
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final name = c.otherName.isEmpty ? l.chatNoName : c.otherName;
    final unread = c.unread > 0;
    return CardBox(
      padding: const EdgeInsets.symmetric(horizontal: S.s3, vertical: S.s3),
      onTap: () => context.push('/chat/${c.id}'),
      child: Row(children: [
        _Avatar(name, thumb: c.thumbnail),
        const SizedBox(width: S.s3),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Flexible(child: Text(name, style: T.strong.copyWith(fontSize: 16), overflow: TextOverflow.ellipsis)),
              if (c.otherVerified) ...[const SizedBox(width: S.s1), const Icon(PhosphorIconsFill.sealCheck, size: 15, color: C.primary)],
              const Spacer(),
              if (c.lastAt != null) Text(_when(context, l, c.lastAt!), style: T.label.copyWith(color: unread ? C.primary : C.ink2, fontWeight: unread ? FontWeight.w700 : null)),
            ]),
            Text(c.listingTitle, maxLines: 1, overflow: TextOverflow.ellipsis, style: T.label.copyWith(color: C.goldInk)),
            const SizedBox(height: 2),
            Row(children: [
              if (c.lastMine) ...[Icon(c.lastSeen ? PhosphorIconsRegular.checks : PhosphorIconsRegular.check, size: 15, color: c.lastSeen ? C.primary : C.ink2), const SizedBox(width: 3)],
              Expanded(
                child: Text(c.lastText ?? '', maxLines: 1, overflow: TextOverflow.ellipsis, style: T.secondary.copyWith(color: unread ? C.ink : C.ink2, fontWeight: unread ? FontWeight.w600 : null)),
              ),
              if (unread)
                Container(
                  margin: const EdgeInsets.only(left: S.s2),
                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                  decoration: BoxDecoration(color: C.primary, borderRadius: BorderRadius.circular(R.pill)),
                  child: Text('${c.unread > 99 ? '99+' : c.unread}', style: T.label.copyWith(color: C.surface, fontWeight: FontWeight.w700)),
                ),
            ]),
          ]),
        ),
      ]),
    );
  }
}

// ---------------------------------------------------------------- one conversation

final _chatProvider = FutureProvider.autoDispose.family<ChatSummary, String>((ref, id) async => ChatSummary.fromJson(await ref.watch(repoProvider).chat(id)));

class ChatScreen extends ConsumerStatefulWidget {
  const ChatScreen({super.key, required this.chatId});
  final String chatId;
  @override
  ConsumerState<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends ConsumerState<ChatScreen> with WidgetsBindingObserver {
  late final ChatThread _t = ChatThread(widget.chatId, ref.read(repoProvider), ref.read(chatSocketProvider));
  final _input = TextEditingController();
  final _focus = FocusNode();
  final _scroll = ScrollController();
  late final ProviderContainer _container;
  String? _blockedReason;
  List<RentalInfo> _rentals = const [];
  int _seenChanges = 0;

  Future<void> _loadRentals() async {
    try {
      final list = (await ref.read(repoProvider).chatRentals(widget.chatId)).map(RentalInfo.fromJson).toList();
      if (mounted) setState(() => _rentals = list);
    } catch (_) {}
  }

  @override
  void initState() {
    super.initState();
    // Kept for dispose(): `ref` must not be used once the screen is closing.
    _container = ProviderScope.containerOf(context, listen: false);
    WidgetsBinding.instance.addObserver(this);
    _t.addListener(_changed);
    unawaited(_t.load());
    unawaited(_loadRentals());
    _scroll.addListener(() {
      // List is reversed: the top of the chat is the end of the scroll.
      if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 300) unawaited(_t.loadOlder());
    });
    _input.addListener(() {
      final looks = looksLikeMobile(_input.text);
      final reason = looks ? L.of(context).chatNumberBlocked : null;
      if (reason != _blockedReason) setState(() => _blockedReason = reason);
      if (_input.text.isNotEmpty) _t.onTyping();
      setState(() {});
    });
  }

  void _changed() {
    if (_t.changes != _seenChanges) {
      _seenChanges = _t.changes;
      unawaited(_loadRentals());
    }
    if (mounted) setState(() {});
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) => _t.visible = state == AppLifecycleState.resumed;

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _t
      ..removeListener(_changed)
      ..dispose();
    _input.dispose();
    _focus.dispose();
    _scroll.dispose();
    // Refresh the chat list (unread counts, last message) after this frame.
    final c = _container;
    Future.microtask(() => c.invalidate(chatsProvider));
    super.dispose();
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _blockedReason != null) return;
    if (looksLikeMobile(text)) return setState(() => _blockedReason = L.of(context).chatNumberBlocked);
    _input.clear();
    final err = await _t.send(text);
    if (err != null && mounted) {
      // Put the text back so nothing typed is lost.
      _input.text = text;
      toast(context, err);
    }
    if (_scroll.hasClients) unawaited(_scroll.animateTo(0, duration: M.normal, curve: M.curve));
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final chat = ref.watch(_chatProvider(widget.chatId));
    final c = chat.value;
    final name = c == null ? '' : (c.otherName.isEmpty ? l.chatNoName : c.otherName);
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        title: c == null
            ? const SizedBox.shrink()
            : InkWell(
                onTap: () => context.push('/item/${c.listingId}'),
                child: Row(children: [
                  _Avatar(name, size: 38, thumb: c.thumbnail),
                  const SizedBox(width: S.s2),
                  Expanded(
                    child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Flexible(child: Text(name, overflow: TextOverflow.ellipsis, style: T.strong.copyWith(fontSize: 17))),
                        if (c.otherVerified) ...[const SizedBox(width: S.s1), const Icon(PhosphorIconsFill.sealCheck, size: 15, color: C.primary)],
                        if (c.otherRating != null) ...[const SizedBox(width: S.s2), const Icon(PhosphorIconsFill.star, size: 13, color: C.gold), Text(' ${c.otherRating!.toStringAsFixed(1)}', style: T.label.copyWith(color: C.ink))],
                      ]),
                      AnimatedSwitcher(
                        duration: M.fast,
                        child: _t.otherTyping
                            ? Text(l.chatTyping, key: const ValueKey('t'), style: T.label.copyWith(color: C.goldInk, fontWeight: FontWeight.w600))
                            : Text(l.chatAbout(c.listingTitle), key: const ValueKey('a'), maxLines: 1, overflow: TextOverflow.ellipsis, style: T.label),
                      ),
                    ]),
                  ),
                ]),
              ),
        actions: [
          if (c != null)
            PopupMenuButton<String>(
              tooltip: l.more,
              onSelected: (v) async {
                if (v == 'item') return context.push('/item/${c.listingId}').then((_) {});
                if (v == 'dates') {
                  if (await showProposeSheet(context, ref, widget.chatId, name, start: c.requestStart, end: c.requestEnd, listingId: c.listingId)) await _loadRentals();
                  return;
                }
                if (v == 'block') {
                  await ref.read(repoProvider).block(c.otherId);
                  ref.invalidate(_chatProvider(widget.chatId));
                  if (context.mounted) toast(context, l.blocked);
                }
                if (v == 'report' && context.mounted) await showReportSheet(context, ref, userId: c.otherId);
              },
              itemBuilder: (_) => [
                PopupMenuItem(value: 'item', child: Text(l.chatAbout(c.listingTitle), maxLines: 1, overflow: TextOverflow.ellipsis)),
                if (c.role == 'owner' && c.canSend) PopupMenuItem(value: 'dates', child: Text(l.rentSendDates)),
                PopupMenuItem(value: 'report', child: Text(l.report)),
                if (!c.iBlocked) PopupMenuItem(value: 'block', child: Text(l.blockOwner)),
              ],
            ),
        ],
      ),
      body: Column(children: [
        if (c != null && !['LIVE', 'RENTED_OUT'].contains(c.listingStatus))
          Container(
            width: double.infinity,
            color: C.neutralSoft,
            padding: const EdgeInsets.symmetric(horizontal: S.screen, vertical: S.s2),
            child: Text(l.chatItemGone, style: T.secondary),
          ),
        if (c != null) _ItemStrip(c, name: name),
        for (final r in _rentals.where((x) => x.open).take(2)) RentalCard(r, onChanged: _loadRentals),
        if (c != null && c.role == 'owner' && c.canSend && !_rentals.any((x) => x.status == 'PROPOSED' || x.status == 'CONFIRMED' || x.status == 'ACTIVE') && _t.messages.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(S.s3, S.s2, S.s3, 0),
            child: Btn(l.rentSendDates, kind: BtnKind.secondary, icon: PhosphorIconsRegular.calendarBlank, onPressed: () async {
              if (await showProposeSheet(context, ref, widget.chatId, name, start: c.requestStart, end: c.requestEnd, listingId: c.listingId)) await _loadRentals();
            }),
          ),
        Expanded(child: _messages(l, c)),
        if (c != null) _composer(l, c),
      ]),
    );
  }

  Widget _messages(L l, ChatSummary? c) {
    if (_t.loading) return const ListSkeleton(rows: 5);
    if (_t.error != null && _t.messages.isEmpty) return ErrorRetry(error: _t.error!, onRetry: _t.load);
    // Newest at the bottom; built reversed so the keyboard and new messages behave.
    final items = <Widget>[];
    if (_t.otherTyping) items.add(const _TypingBubble());
    for (var i = _t.messages.length - 1; i >= 0; i--) {
      final m = _t.messages[i];
      final prev = i > 0 ? _t.messages[i - 1] : null;
      final next = i < _t.messages.length - 1 ? _t.messages[i + 1] : null;
      final grouped = next != null && next.mine == m.mine && next.at.difference(m.at).inMinutes < 3;
      items.add(_Bubble(m, tail: !grouped, onRetry: m.state == SendState.failed ? () => _t.send(m.text, retry: m) : null));
      if (prev == null || !_sameDay(prev.at, m.at)) items.add(_DayChip(m.at));
    }
    if (!_t.hasMore) items.add(const _SafetyNote());
    if (_t.loadingOlder) items.add(const Padding(padding: EdgeInsets.all(S.s3), child: Center(child: SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2)))));
    return ListView(
      controller: _scroll,
      reverse: true,
      padding: const EdgeInsets.fromLTRB(S.s3, S.s3, S.s3, S.s2),
      children: items,
    );
  }

  static bool _sameDay(DateTime a, DateTime b) => a.year == b.year && a.month == b.month && a.day == b.day;

  Widget _composer(L l, ChatSummary c) {
    if (!c.canSend) {
      return SafeArea(
        top: false,
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(S.s4),
          color: C.neutralSoft,
          child: Row(children: [
            const Icon(PhosphorIconsRegular.prohibit, size: 18, color: C.ink2),
            const SizedBox(width: S.s2),
            Expanded(child: Text(c.iBlocked ? l.chatYouBlocked : l.chatCantReply, style: T.secondary)),
          ]),
        ),
      );
    }
    // Lines set by the admin (Settings → Chat quick replies), built-in ones if none.
    final qr = ref.watch(settingsProvider).value?.quickReplies ?? const {};
    final fromServer = qr['${c.role}${ref.watch(hindiProvider) ? 'Hi' : ''}'] ?? const <String>[];
    final quick = fromServer.isNotEmpty ? fromServer : (c.role == 'seeker' ? [l.chatAsk1, l.chatAsk2, l.chatAsk3] : [l.chatOwner1, l.chatOwner2, l.chatOwner3]);
    final canSend = _input.text.trim().isNotEmpty && _blockedReason == null;
    return SafeArea(
      top: false,
      child: Container(
        decoration: const BoxDecoration(color: C.surface, border: Border(top: BorderSide(color: C.line))),
        padding: const EdgeInsets.fromLTRB(S.s3, S.s2, S.s3, S.s2),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          AnimatedSize(
            duration: M.normal,
            child: _blockedReason == null
                ? const SizedBox(width: double.infinity)
                : Container(
                    width: double.infinity,
                    margin: const EdgeInsets.only(bottom: S.s2),
                    padding: const EdgeInsets.all(S.s3),
                    decoration: BoxDecoration(color: C.dangerSoft, borderRadius: BorderRadius.circular(R.input)),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Icon(PhosphorIconsRegular.prohibit, size: 18, color: C.danger),
                      const SizedBox(width: S.s2),
                      Expanded(child: Text(_blockedReason!, style: T.secondary.copyWith(color: C.danger))),
                    ]),
                  ),
          ),
          if (_input.text.isEmpty)
            SizedBox(
              height: 40,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: quick.length,
                separatorBuilder: (_, _) => const SizedBox(width: S.s2),
                // Fills the box so it can be changed before sending.
                itemBuilder: (_, i) => ActionChip(
                  label: Text(quick[i]),
                  onPressed: withTick(() {
                    _input
                      ..text = quick[i]
                      ..selection = TextSelection.collapsed(offset: quick[i].length);
                    _focus.requestFocus();
                  }),
                ),
              ),
            ),
          const SizedBox(height: S.s1),
          Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Expanded(
              child: TextField(
                controller: _input,
                focusNode: _focus,
                minLines: 1,
                maxLines: 5,
                maxLength: 1000,
                textCapitalization: TextCapitalization.sentences,
                keyboardType: TextInputType.multiline,
                decoration: InputDecoration(
                  hintText: l.chatHint,
                  counterText: '',
                  contentPadding: const EdgeInsets.symmetric(horizontal: S.s4, vertical: S.s3),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(24), borderSide: const BorderSide(color: C.inputLine)),
                  enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(24), borderSide: const BorderSide(color: C.inputLine)),
                  focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(24), borderSide: const BorderSide(color: C.primary, width: 1.5)),
                ),
              ),
            ),
            const SizedBox(width: S.s2),
            Pressable(
              onTap: canSend ? _send : null,
              scale: 0.9,
              child: AnimatedContainer(
                duration: M.fast,
                width: 48,
                height: 48,
                decoration: BoxDecoration(color: canSend ? C.primary : C.inputLine, shape: BoxShape.circle),
                child: IconButton(
                  tooltip: l.chatHint,
                  onPressed: canSend ? withTick(_send) : null,
                  icon: const Icon(PhosphorIconsFill.paperPlaneRight, color: C.surface, size: 22),
                ),
              ),
            ),
          ]),
        ]),
      ),
    );
  }
}

/// The item this chat is about, pinned under the header for both people, so
/// the owner knows at once which of their items the person is asking about.
class _ItemStrip extends StatelessWidget {
  const _ItemStrip(this.c, {required this.name});
  final ChatSummary c;
  final String name;
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final price = c.rentDay != null ? '${rupees(c.rentDay!)}${l.perDay}' : c.rentWeek != null ? '${rupees(c.rentWeek!)}${l.perWeek}' : c.rentMonth != null ? '${rupees(c.rentMonth!)}${l.perMonth}' : '';
    final asked = c.requestStart == null || c.requestEnd == null
        ? null
        : l.chatAskedDates('${DateFormat('d MMM', locale).format(c.requestStart!)} – ${DateFormat('d MMM', locale).format(c.requestEnd!)}');
    return Material(
      color: C.surface,
      child: InkWell(
        onTap: () => context.push('/item/${c.listingId}'),
        child: Container(
          padding: const EdgeInsets.fromLTRB(S.screen, S.s2, S.screen, S.s2),
          decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: C.line))),
          child: Row(children: [
            SizedBox(width: 48, child: Photo(c.thumbnail, ratio: 1, radius: R.chip)),
            const SizedBox(width: S.s3),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(c.role == 'seeker' ? l.chatAboutSeeker : l.chatAboutOwner(name), style: T.label.copyWith(color: C.primary, fontWeight: FontWeight.w600)),
                Text(c.listingTitle, maxLines: 1, overflow: TextOverflow.ellipsis, style: T.strong.copyWith(fontSize: 15)),
                Text([if (price.isNotEmpty) price, ?asked].join(' · '), maxLines: 1, overflow: TextOverflow.ellipsis, style: T.label),
              ]),
            ),
            const Icon(PhosphorIconsRegular.caretRight, size: 16, color: C.ink2),
          ]),
        ),
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble(this.m, {required this.tail, this.onRetry});
  final ChatMsg m;
  final bool tail;
  final VoidCallback? onRetry;
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final mine = m.mine;
    final fg = mine ? C.surface : C.ink;
    final meta = mine ? C.onPrimaryMuted : C.ink2;
    final r = const Radius.circular(18);
    final small = const Radius.circular(5);
    final bubble = Container(
      constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.78),
      margin: EdgeInsets.only(top: tail ? S.s2 : 2),
      padding: const EdgeInsets.fromLTRB(S.s3, S.s2, S.s3, 6),
      decoration: BoxDecoration(
        color: mine ? C.primary : C.surface,
        border: mine ? null : Border.all(color: C.line),
        borderRadius: BorderRadius.only(topLeft: r, topRight: r, bottomLeft: mine || !tail ? r : small, bottomRight: !mine || !tail ? r : small),
      ),
      child: Wrap(alignment: WrapAlignment.end, crossAxisAlignment: WrapCrossAlignment.end, spacing: S.s2, children: [
        SelectableText(m.text, style: T.body15.copyWith(color: fg, height: 1.35)),
        Row(mainAxisSize: MainAxisSize.min, children: [
          Text(_clock(context, m.at), style: T.label.copyWith(fontSize: 11, color: meta)),
          if (mine) ...[
            const SizedBox(width: 3),
            Icon(
              switch (m.state) {
                SendState.sending => PhosphorIconsRegular.clock,
                SendState.failed => PhosphorIconsRegular.warningCircle,
                SendState.sent => m.seenAt != null ? PhosphorIconsRegular.checks : PhosphorIconsRegular.check,
              },
              size: 15,
              // Seen ticks in gold, like the blue ticks people know.
              color: m.state == SendState.failed ? C.peach : (m.seenAt != null ? C.onPrimary : meta),
            ),
          ],
        ]),
      ]),
    );
    return FadeSlideIn(
      child: Column(crossAxisAlignment: mine ? CrossAxisAlignment.end : CrossAxisAlignment.start, children: [
        GestureDetector(onTap: onRetry, child: bubble),
        if (m.state == SendState.failed)
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              const Icon(PhosphorIconsRegular.arrowClockwise, size: 13, color: C.danger),
              const SizedBox(width: 3),
              Text(m.error ?? l.chatNotSent, style: T.label.copyWith(color: C.danger)),
            ]),
          ),
        if (m.warn)
          Container(
            constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.78),
            margin: const EdgeInsets.only(top: 4),
            padding: const EdgeInsets.symmetric(horizontal: S.s3, vertical: S.s2),
            decoration: BoxDecoration(color: C.accentSoft, borderRadius: BorderRadius.circular(R.input), border: Border.all(color: C.accentLine)),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              const Icon(PhosphorIconsRegular.warningCircle, size: 16, color: C.danger),
              const SizedBox(width: S.s2),
              Flexible(child: Text(l.chatScamWarn, style: T.label.copyWith(color: C.danger))),
            ]),
          ),
      ]),
    );
  }
}

class _DayChip extends StatelessWidget {
  const _DayChip(this.at);
  final DateTime at;
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final now = DateTime.now();
    final d = DateTime(at.year, at.month, at.day);
    final days = DateTime(now.year, now.month, now.day).difference(d).inDays;
    final text = days == 0 ? l.chatToday : days == 1 ? l.chatYesterday : DateFormat('d MMMM y', Localizations.localeOf(context).languageCode).format(at);
    return Center(
      child: Container(
        margin: const EdgeInsets.symmetric(vertical: S.s3),
        padding: const EdgeInsets.symmetric(horizontal: S.s3, vertical: 4),
        decoration: BoxDecoration(color: C.surface, borderRadius: BorderRadius.circular(R.chip), border: Border.all(color: C.line)),
        child: Text(text, style: T.label.copyWith(color: C.ink2, fontWeight: FontWeight.w600)),
      ),
    );
  }
}

class _SafetyNote extends StatelessWidget {
  const _SafetyNote();
  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.fromLTRB(S.s4, S.s2, S.s4, S.s3),
        padding: const EdgeInsets.all(S.s3),
        decoration: BoxDecoration(color: C.goldSoft, borderRadius: BorderRadius.circular(R.card)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Icon(PhosphorIconsFill.sealCheck, size: 18, color: C.goldInk),
          const SizedBox(width: S.s2),
          Expanded(child: Text(L.of(context).chatSafety, style: T.label.copyWith(color: C.goldInk, height: 1.4))),
        ]),
      );
}

/// Three dots that bounce one after another.
class _TypingBubble extends StatefulWidget {
  const _TypingBubble();
  @override
  State<_TypingBubble> createState() => _TypingBubbleState();
}

class _TypingBubbleState extends State<_TypingBubble> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 900))..repeat();
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.centerLeft,
        child: Container(
          margin: const EdgeInsets.only(top: S.s2),
          padding: const EdgeInsets.symmetric(horizontal: S.s4, vertical: S.s3),
          decoration: BoxDecoration(color: C.surface, border: Border.all(color: C.line), borderRadius: BorderRadius.circular(18)),
          child: Semantics(
            label: L.of(context).chatTyping,
            child: AnimatedBuilder(
              animation: _c,
              builder: (_, _) => Row(mainAxisSize: MainAxisSize.min, children: [
                for (var i = 0; i < 3; i++)
                  Transform.translate(
                    offset: Offset(0, reduceMotion(context) ? 0 : -3.5 * math.sin(((_c.value + (3 - i) * 0.18) % 1) * math.pi)),
                    child: Container(margin: const EdgeInsets.symmetric(horizontal: 2), width: 7, height: 7, decoration: const BoxDecoration(color: C.ink2, shape: BoxShape.circle)),
                  ),
              ]),
            ),
          ),
        ),
      );
}
