import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Tokens live only in the Android Keystore-backed secure storage, never in
/// SharedPreferences or files (M9). Everything is wiped on logout.
class SecureStore {
  SecureStore([FlutterSecureStorage? storage]) : _s = storage ?? const FlutterSecureStorage();
  final FlutterSecureStorage _s;

  static const _access = 'access_token';
  static const _refresh = 'refresh_token';
  static const _safetySeen = 'safety_seen';
  static const _pushAsked = 'push_asked';
  static const _introSeen = 'intro_seen';

  Future<String?> get accessToken => _s.read(key: _access);
  Future<String?> get refreshToken => _s.read(key: _refresh);

  Future<void> saveTokens(String access, String refresh) async {
    await _s.write(key: _access, value: access);
    await _s.write(key: _refresh, value: refresh);
  }

  Future<bool> flag(String key) async => (await _s.read(key: key)) == '1';
  Future<void> setFlag(String key) => _s.write(key: key, value: '1');
  Future<bool> get safetySeen => flag(_safetySeen);
  Future<void> markSafetySeen() => setFlag(_safetySeen);
  Future<bool> get pushAsked => flag(_pushAsked);
  Future<void> markPushAsked() => setFlag(_pushAsked);

  /// Posters show once per phone.
  Future<bool> posterSeen(String id) => flag('poster_$id');
  Future<void> markPosterSeen(String id) => setFlag('poster_$id');

  /// Small comma-separated lists (e.g. ids of items a guest looked at).
  Future<List<String>> readList(String key) async => ((await _s.read(key: key)) ?? '').split(',').where((x) => x.isNotEmpty).toList();
  Future<void> writeList(String key, List<String> v) => v.isEmpty ? _s.delete(key: key) : _s.write(key: key, value: v.join(','));

  Future<bool> get introSeen => flag(_introSeen);
  Future<void> markIntroSeen() => setFlag(_introSeen);

  /// Logout wipes everything except "saw the intro", so the slides don't
  /// come back every time someone signs out.
  Future<void> clear() async {
    final intro = await introSeen;
    await _s.deleteAll();
    if (intro) await markIntroSeen();
  }
}
