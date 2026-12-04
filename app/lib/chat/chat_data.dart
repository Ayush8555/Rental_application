import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:web_socket_channel/web_socket_channel.dart';
import '../core/api.dart';
import '../core/config.dart';
import '../data/models.dart';
import '../data/repo.dart';
import '../state/app_state.dart';

// ---------------------------------------------------------------- models

class ChatSummary {
  ChatSummary.fromJson(Json j)
      : id = j['id'] as String,
        role = j['role'] as String,
        listingId = (j['listing'] as Json)['id'] as String,
        listingTitle = (j['listing'] as Json)['title'] as String,
        listingStatus = (j['listing'] as Json)['status'] as String,
        thumbnail = (j['listing'] as Json)['thumbnail'] as String?,
        rentDay = (j['listing'] as Json)['rentDayPaise'] as int?,
        rentWeek = (j['listing'] as Json)['rentWeekPaise'] as int?,
        rentMonth = (j['listing'] as Json)['rentMonthPaise'] as int?,
        otherId = (j['other'] as Json)['id'] as String,
        otherName = (j['other'] as Json)['firstName'] as String,
        otherVerified = (j['other'] as Json)['idVerified'] as bool,
        otherRating = (((j['other'] as Json)['rating'] as Json?)?['avg'] as num?)?.toDouble(),
        unread = j['unread'] as int,
        lastText = (j['lastMessage'] as Json?)?['text'] as String?,
        lastMine = (j['lastMessage'] as Json?)?['mine'] as bool? ?? false,
        lastSeen = (j['lastMessage'] as Json?)?['seen'] as bool? ?? false,
        lastAt = DateTime.tryParse(j['lastMessageAt'] as String? ?? '')?.toLocal(),
        canSend = j['canSend'] as bool,
        iBlocked = j['iBlocked'] as bool,
        requestStart = DateTime.tryParse(((j['request'] as Json?)?['startDate'] as String?) ?? ''),
        requestEnd = DateTime.tryParse(((j['request'] as Json?)?['endDate'] as String?) ?? '');
  /// Dates the seeker asked for from the item page.
  final DateTime? requestStart, requestEnd;
  final String id, role, listingId, listingTitle, listingStatus, otherId, otherName;
  final String? thumbnail, lastText;
  final int? rentDay, rentWeek, rentMonth;
  final bool otherVerified, lastMine, lastSeen, canSend, iBlocked;
  final int unread;
  final double? otherRating;
  final DateTime? lastAt;
}

enum SendState { sending, sent, failed }

class ChatMsg {
  ChatMsg({required this.id, required this.clientId, required this.text, required this.mine, required this.at, this.seenAt, this.warn = false, this.state = SendState.sent, this.error});
  ChatMsg.fromJson(Json j)
      : id = j['id'] as String,
        clientId = j['clientId'] as String?,
        text = j['text'] as String,
        mine = j['mine'] as bool,
        warn = j['warn'] as bool? ?? false,
        at = DateTime.parse(j['createdAt'] as String).toLocal(),
        seenAt = DateTime.tryParse(j['seenAt'] as String? ?? '')?.toLocal(),
        state = SendState.sent,
        error = null;
  String? id;
  final String? clientId;
  final String text;
  final bool mine, warn;
  DateTime at;
  DateTime? seenAt;
  SendState state;
  String? error;
}

String newClientId() {
  // RFC 4122 v4 from a secure random source.
  final r = Random.secure();
  final b = List<int>.generate(16, (_) => r.nextInt(256));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  final h = b.map((x) => x.toRadixString(16).padLeft(2, '0')).join();
  return '${h.substring(0, 8)}-${h.substring(8, 12)}-${h.substring(12, 16)}-${h.substring(16, 20)}-${h.substring(20)}';
}

// ---------------------------------------------------------------- number check (same rules as the server)
// Mirrors backend/src/lib/phone-guard.ts: digits from any script, keycap and
// circled digits, number words (English, Hindi, Devanagari), look-alike
// letters, then digit runs joined across short gaps. Keep the two in sync.

const _words = {
  'zero': '0', 'oh': '0', 'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9',
  'shunya': '0', 'sunya': '0', 'shoonya': '0', 'ek': '1', 'do': '2', 'teen': '3', 'tin': '3', 'char': '4', 'chaar': '4', 'paanch': '5', 'panch': '5', 'panj': '5',
  'chhe': '6', 'chhah': '6', 'chah': '6', 'che': '6', 'saat': '7', 'sat': '7', 'aath': '8', 'ath': '8', 'aat': '8', 'nau': '9', 'no': '9', 'nao': '9',
  'शून्य': '0', 'सुन्न': '0', 'जीरो': '0', 'एक': '1', 'दो': '2', 'तीन': '3', 'चार': '4', 'पांच': '5', 'पाँच': '5', 'छह': '6', 'छः': '6', 'छे': '6',
  'सात': '7', 'आठ': '8', 'नौ': '9', 'नो': '9',
};
final _wordAlt = (_words.keys.toList()..sort((a, b) => b.length - a.length)).map(RegExp.escape).join('|');
final _wordRunRe = RegExp('(?<![\\p{L}\\p{M}])(?:$_wordAlt)+(?![\\p{L}\\p{M}])', caseSensitive: false, unicode: true);
final _wordOneRe = RegExp(_wordAlt, caseSensitive: false, unicode: true);
final _repeatRe = RegExp(r'(?<![\p{L}\p{M}])(double|dabal|dubal|triple|tripal)[\s\-_.]*(\d)', caseSensitive: false, unicode: true);
final _nd = RegExp(r'\p{Nd}', unicode: true);
final _letter = RegExp(r'[\p{L}\p{M}]', unicode: true);
final _dateRe = RegExp(r'(?<!\d)(?:(?:0?[1-9]|[12]\d|3[01])[/.-](?:0?[1-9]|1[0-2])[/.-]20[2-3]\d|20[2-3]\d-(?:0?[1-9]|1[0-2])-(?:0?[1-9]|[12]\d|3[01]))(?!\d)');
final _mobileExact = RegExp(r'^(?:91|0)?[6-9]\d{9}$');
final _mobileTail = RegExp(r'[6-9]\d{9}$');
const _drop = {0x00ad, 0x034f, 0x180e, 0x200b, 0x200c, 0x200d, 0x2060, 0xfe0e, 0xfe0f, 0xfeff, 0x20e3};
const _lookalike = {'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 'і': 'i', 'ο': 'o', 'α': 'a', 'ε': 'e', 'ι': 'i', 'О': 'O', 'Ο': 'O'};

String? _digitOf(int cp) {
  if (cp >= 0x30 && cp <= 0x39) return String.fromCharCode(cp);
  if (cp >= 0x2460 && cp <= 0x2468) return '${cp - 0x2460 + 1}'; // ①..⑨
  if (cp >= 0x2776 && cp <= 0x277e) return '${cp - 0x2776 + 1}'; // ❶..❾
  if (cp >= 0x2780 && cp <= 0x2788) return '${cp - 0x2780 + 1}'; // ➀..➈
  if (cp >= 0x278a && cp <= 0x2792) return '${cp - 0x278a + 1}'; // ➊..➒
  if (cp >= 0x24f5 && cp <= 0x24fd) return '${cp - 0x24f5 + 1}'; // ⓵..⓽
  if (cp == 0x24ea || cp == 0x24ff) return '0';
  final ch = String.fromCharCode(cp);
  if (!_nd.hasMatch(ch)) return null;
  var start = cp;
  while (start > 0 && cp - start < 60 && _nd.hasMatch(String.fromCharCode(start - 1))) {
    start--;
  }
  return '${(cp - start) % 10}';
}

String _norm(String t) {
  final b = StringBuffer();
  for (final cp in t.runes) {
    if (_drop.contains(cp)) continue;
    final ch = String.fromCharCode(cp);
    b.write(_digitOf(cp) ?? _lookalike[ch] ?? ch);
  }
  var s = b.toString();
  s = s.replaceAllMapped(_wordRunRe, (m) => m[0]!.replaceAllMapped(_wordOneRe, (w) => _words[w[0]!.toLowerCase()] ?? w[0]!));
  s = s.replaceAllMapped(_repeatRe, (m) => m[2]! * (m[1]!.toLowerCase().startsWith('t') ? 3 : 2));
  s = s.replaceAllMapped(RegExp(r'(?<=\d[\s.\-_/]*)[oO](?![a-zA-Z])'), (_) => '0');
  s = s.replaceAllMapped(RegExp(r'[oO](?=[\s.\-_/]*\d)(?<![a-zA-Z][oO])'), (_) => '0');
  s = s.replaceAllMapped(RegExp(r'(?<=\d[\s.\-_/]*)[lI|](?![a-zA-Z])'), (_) => '1');
  return s.replaceAllMapped(_dateRe, (m) => ' ' * m[0]!.length);
}

bool _joinable(String gap) {
  final letters = _letter.allMatches(gap).length;
  if (letters == 0) return gap.length <= 12;
  return letters <= 4 && gap.length <= 6;
}

/// Quick check before sending, so the person sees the reason at once. The
/// server checks again (and also catches numbers split over messages).
bool looksLikeMobile(String text) {
  final t = _norm(text);
  final runs = RegExp(r'\d+').allMatches(t).toList();
  for (var i = 0; i < runs.length; i++) {
    final first = runs[i][0]!;
    if (first.length >= 10 && _mobileTail.hasMatch(first)) return true;
    if (_mobileExact.hasMatch(first)) return true;
    var acc = first;
    for (var j = i + 1; j < runs.length && acc.length < 12; j++) {
      if (!_joinable(t.substring(runs[j - 1].end, runs[j].start))) break;
      acc += runs[j][0]!;
      if (acc.length > 12) break;
      if (_mobileExact.hasMatch(acc) || (acc.length > 10 && _mobileTail.hasMatch(acc))) return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------- live socket

class ChatEvent {
  ChatEvent(this.type, this.data);
  final String type;
  final Json data;
  String? get chatId => data['chatId'] as String?;
}

/// One socket for the whole app while signed in and open. Reconnects with
/// backoff; tells listeners when it comes back so they can catch up.
class ChatSocket with WidgetsBindingObserver {
  ChatSocket(this._repo, this._signedIn) {
    WidgetsBinding.instance.addObserver(this);
  }
  final Repo _repo;
  final bool Function() _signedIn;
  final _events = StreamController<ChatEvent>.broadcast();
  final connected = ValueNotifier<bool>(false);
  WebSocketChannel? _ch;
  StreamSubscription<dynamic>? _sub;
  Timer? _retry, _ping;
  int _attempt = 0;
  bool _foreground = true, _disposed = false;

  Stream<ChatEvent> get events => _events.stream;

  Future<void> start() async {
    if (_disposed || _ch != null || !_signedIn() || !_foreground) return;
    try {
      final t = await _repo.chatTicket();
      final base = Uri.parse(Config.apiUrl);
      final uri = base.replace(scheme: base.scheme == 'https' ? 'wss' : 'ws', path: '/ws', queryParameters: {'ticket': t});
      final ch = WebSocketChannel.connect(uri);
      _ch = ch;
      await ch.ready;
      _sub = ch.stream.listen(_onFrame, onDone: _onClosed, onError: (_) => _onClosed());
      _ping = Timer.periodic(const Duration(seconds: 25), (_) => _send({'type': 'ping'}));
    } catch (_) {
      _onClosed();
    }
  }

  void _onFrame(dynamic raw) {
    try {
      final j = jsonDecode(raw as String) as Json;
      final type = j['type'] as String? ?? '';
      if (type == 'ready') {
        _attempt = 0;
        connected.value = true;
        _events.add(ChatEvent('reconnected', const {}));
        return;
      }
      if (type == 'pong') return;
      _events.add(ChatEvent(type, j));
    } catch (_) {}
  }

  void _onClosed() {
    final code = _ch?.closeCode;
    _teardown();
    connected.value = false;
    // 4003: account signed out or blocked. Do not hammer the server.
    if (_disposed || !_signedIn() || !_foreground || code == 4003) return;
    final wait = [1, 2, 5, 10, 20, 30][min(_attempt++, 5)];
    _retry = Timer(Duration(seconds: wait), start);
  }

  void _teardown() {
    _ping?.cancel();
    _retry?.cancel();
    unawaited(_sub?.cancel());
    _sub = null;
    unawaited(_ch?.sink.close());
    _ch = null;
  }

  void _send(Json j) {
    try {
      _ch?.sink.add(jsonEncode(j));
    } catch (_) {}
  }

  void typing(String chatId) => _send({'type': 'typing', 'chatId': chatId});

  void stop() {
    _teardown();
    connected.value = false;
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Socket only while the app is open; push covers the rest.
    _foreground = state == AppLifecycleState.resumed;
    if (_foreground) {
      unawaited(start());
    } else {
      stop();
    }
  }

  void dispose() {
    _disposed = true;
    WidgetsBinding.instance.removeObserver(this);
    stop();
    unawaited(_events.close());
  }
}

final chatSocketProvider = Provider<ChatSocket>((ref) {
  final s = ChatSocket(ref.watch(repoProvider), () => ref.read(sessionProvider).signedIn);
  ref.onDispose(s.dispose);
  return s;
});

/// Inbox. Refreshed whenever a chat event arrives.
final chatsProvider = FutureProvider<({List<ChatSummary> items, int unread})>((ref) async {
  if (!ref.watch(sessionProvider.select((s) => s.signedIn))) return (items: <ChatSummary>[], unread: 0);
  final r = await ref.watch(repoProvider).chats();
  return (items: (r['items'] as List).map((e) => ChatSummary.fromJson(e as Json)).toList(), unread: r['unread'] as int);
});

/// Starts the socket when signed in and keeps the inbox fresh. Watched once from the app shell.
final chatLiveProvider = Provider<void>((ref) {
  final signedIn = ref.watch(sessionProvider.select((s) => s.signedIn));
  final socket = ref.watch(chatSocketProvider);
  if (!signedIn) {
    socket.stop();
    return;
  }
  unawaited(socket.start());
  final sub = socket.events.listen((e) {
    if (e.type == 'message' || e.type == 'seen' || e.type == 'reconnected') ref.invalidate(chatsProvider);
  });
  ref.onDispose(sub.cancel);
});

// ---------------------------------------------------------------- one conversation

/// Messages of one chat: older pages, live events, optimistic sends.
class ChatThread extends ChangeNotifier {
  ChatThread(this.chatId, this._repo, this._socket) {
    _sub = _socket.events.listen(_onEvent);
  }
  final String chatId;
  final Repo _repo;
  final ChatSocket _socket;
  late final StreamSubscription<ChatEvent> _sub;
  final List<ChatMsg> messages = [];
  bool loading = true, hasMore = false, loadingOlder = false, otherTyping = false;

  /// Goes up when the server says something about this chat changed (a rental was proposed, confirmed…).
  int changes = 0;
  Object? error;
  Timer? _typingOff;
  DateTime _lastTypingSent = DateTime(2000);
  bool _visible = true;

  Future<void> load() async {
    try {
      final r = await _repo.chatMessages(chatId);
      messages
        ..clear()
        ..addAll((r['items'] as List).map((e) => ChatMsg.fromJson(e as Json)));
      hasMore = r['hasMore'] as bool;
      error = null;
      unawaited(markSeen());
    } catch (e) {
      error = e;
    }
    loading = false;
    notifyListeners();
  }

  Future<void> loadOlder() async {
    if (loadingOlder || !hasMore || messages.isEmpty) return;
    final first = messages.firstWhere((m) => m.id != null, orElse: () => messages.first);
    if (first.id == null) return;
    loadingOlder = true;
    notifyListeners();
    try {
      final r = await _repo.chatMessages(chatId, before: first.id);
      messages.insertAll(0, (r['items'] as List).map((e) => ChatMsg.fromJson(e as Json)));
      hasMore = r['hasMore'] as bool;
    } catch (_) {}
    loadingOlder = false;
    notifyListeners();
  }

  /// After a reconnect: fetch whatever arrived while the socket was down.
  Future<void> catchUp() async {
    final last = messages.lastWhere((m) => m.id != null, orElse: () => ChatMsg(id: null, clientId: null, text: '', mine: false, at: DateTime(2000)));
    if (last.id == null) return load();
    try {
      final r = await _repo.chatMessages(chatId, after: last.id);
      for (final e in (r['items'] as List).cast<Json>()) {
        _merge(ChatMsg.fromJson(e));
      }
      notifyListeners();
      unawaited(markSeen());
    } catch (_) {}
  }

  void _merge(ChatMsg m) {
    final i = messages.indexWhere((x) => (x.id != null && x.id == m.id) || (m.clientId != null && x.clientId == m.clientId));
    if (i >= 0) {
      messages[i] = m;
    } else {
      messages.add(m);
      messages.sort((a, b) => a.at.compareTo(b.at));
    }
  }

  void _onEvent(ChatEvent e) {
    if (e.type == 'reconnected') {
      unawaited(catchUp());
      return;
    }
    if (e.chatId != chatId) return;
    switch (e.type) {
      case 'message':
        final m = ChatMsg.fromJson(e.data['message'] as Json);
        _merge(m);
        if (!m.mine) {
          otherTyping = false;
          if (_visible) unawaited(markSeen());
        }
      case 'typing':
        otherTyping = true;
        _typingOff?.cancel();
        _typingOff = Timer(const Duration(seconds: 4), () {
          otherTyping = false;
          notifyListeners();
        });
      case 'chat':
        changes++;
      case 'seen':
        final at = DateTime.tryParse(e.data['at'] as String? ?? '')?.toLocal() ?? DateTime.now();
        for (final m in messages) {
          if (m.mine && m.seenAt == null && m.state == SendState.sent) m.seenAt = at;
        }
    }
    notifyListeners();
  }

  set visible(bool v) {
    _visible = v;
    if (v) unawaited(markSeen());
  }

  Future<void> markSeen() async {
    if (messages.any((m) => !m.mine && m.seenAt == null)) {
      try {
        await _repo.chatSeen(chatId);
        for (final m in messages) {
          if (!m.mine) m.seenAt ??= DateTime.now();
        }
      } catch (_) {}
    }
  }

  void onTyping() {
    final now = DateTime.now();
    if (now.difference(_lastTypingSent) < const Duration(seconds: 3)) return;
    _lastTypingSent = now;
    _socket.typing(chatId);
  }

  /// Shows the bubble at once (clock icon), then swaps in the saved copy.
  Future<String?> send(String text, {ChatMsg? retry}) async {
    final m = retry ?? ChatMsg(id: null, clientId: newClientId(), text: text, mine: true, at: DateTime.now(), state: SendState.sending);
    if (retry == null) {
      messages.add(m);
    } else {
      m.state = SendState.sending;
      m.error = null;
    }
    notifyListeners();
    try {
      final saved = ChatMsg.fromJson(await _repo.sendChatMessage(chatId, m.clientId!, m.text));
      _merge(saved);
      notifyListeners();
      return null;
    } on ApiException catch (e) {
      if (e.code == 'PHONE_NOT_ALLOWED' || e.code == 'CHAT_BLOCKED' || e.code == 'EMPTY_MESSAGE') {
        // Not something a retry fixes: take the bubble back out.
        messages.remove(m);
        notifyListeners();
        return e.message;
      }
      m.state = SendState.failed;
      m.error = e.message;
      notifyListeners();
      return null;
    } catch (_) {
      m.state = SendState.failed;
      notifyListeners();
      return null;
    }
  }

  @override
  void dispose() {
    _typingOff?.cancel();
    unawaited(_sub.cancel());
    super.dispose();
  }
}
