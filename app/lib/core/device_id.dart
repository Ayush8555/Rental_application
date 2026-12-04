import 'dart:math';

import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Android's per-app device id (Settings.Secure.ANDROID_ID). It stays the same
/// across reinstalls of the same signed app, so free trials cannot be taken
/// again by reinstalling. Read through a tiny channel in MainActivity.kt.
///
/// The server needs a valid id on every sign-in and refresh. If the Android id
/// cannot be read, a random id is made once and kept in secure storage, so it
/// is never a value shared with other phones.
class DeviceId {
  static const _channel = MethodChannel('in.rentnook.app/device');
  static const _fallbackKey = 'device_fallback_id';
  static final _valid = RegExp(r'^[A-Za-z0-9_-]{8,128}$');
  static String? _cached;

  static Future<String> get() async {
    if (_cached != null) return _cached!;
    try {
      final id = await _channel.invokeMethod<String>('androidId');
      if (id != null && _valid.hasMatch(id)) return _cached = 'a-$id';
    } catch (_) {}
    return _cached = await _fallback();
  }

  static Future<String> _fallback() async {
    const storage = FlutterSecureStorage();
    try {
      final saved = await storage.read(key: _fallbackKey);
      if (saved != null && _valid.hasMatch(saved)) return saved;
    } catch (_) {}
    final made = 'r-${_random()}';
    try {
      await storage.write(key: _fallbackKey, value: made);
    } catch (_) {}
    return made;
  }

  static String _random() {
    final r = Random.secure();
    return List.generate(32, (_) => r.nextInt(16).toRadixString(16)).join();
  }
}
