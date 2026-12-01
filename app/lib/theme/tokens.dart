import 'package:flutter/material.dart';

/// Design tokens from BUILD_PLAN section 8. Screens use these only; no raw
/// colours, sizes or font names anywhere else.
abstract final class C {
  // Warm palette: ivory, maroon, espresso, champagne gold, taupe, terracotta.
  static const primary = Color(0xFF802424); // maroon, 10% lighter than #581818
  static const primaryDark = Color(0xFF581818);
  static const primarySoft = Color(0xFFF3E7E2);
  static const ink = Color(0xFF281818); // espresso
  static const ink2 = Color(0xFF80685F); // muted taupe
  static const line = Color(0xFFE9E0D6);
  static const surface = Color(0xFFFFFDFA);
  static const background = Color(0xFFF8F5F0); // warm ivory
  static const accent = Color(0xFFA33D2E); // terracotta
  static const gold = Color(0xFFD8A858); // antique champagne gold
  static const goldSoft = Color(0xFFF8EBD3);
  static const goldInk = Color(0xFF7A5418); // gold text that is readable on ivory
  static const peach = Color(0xFFFBE3D2);
  static const whatsapp = Color(0xFF15803D);
  static const danger = Color(0xFFB42318);
  static const dangerSoft = Color(0xFFFBE9E6);
  static const warning = goldInk;
  static const warningSoft = goldSoft;
  static const navy = ink;
  static const neutralSoft = Color(0xFFF0EAE3);
  static const placeholder = Color(0xFFEFE7DE);
  static const inputLine = Color(0xFFD9CDC1);
  static const accentSoft = Color(0xFFFBEDE7);
  static const accentLine = Color(0xFFF0CDBF);
  static const shadow = Color(0x1A281818);
  static const onPrimarySoft = Color(0x26FFFFFF); // white 15% on maroon
  static const onPrimaryMuted = Color(0xD9FFFFFF); // white 85% on maroon

  /// Soft backgrounds that rotate across category tiles.
  static const tints = [primarySoft, goldSoft, accentSoft, Color(0xFFEDE6E0), peach, Color(0xFFF1E3D9)];
  static const tintInk = [primary, goldInk, accent, ink2, Color(0xFF9A4A2C), primaryDark];

  /// Confetti.
  static const party = [primary, accent, gold, peach, surface, Color(0xFFE7C27E), Color(0xFFC86B52)];
}

abstract final class S {
  static const s1 = 4.0;
  static const s2 = 8.0;
  static const s3 = 12.0;
  static const s4 = 16.0;
  static const s5 = 20.0;
  static const s6 = 24.0;
  static const s8 = 32.0;
  static const screen = 16.0; // side padding on every screen
  static const touch = 48.0;
}

abstract final class R {
  static const input = 12.0;
  static const button = 14.0;
  static const card = 14.0;
  static const tile = 18.0;
  static const sheet = 20.0;
  static const pill = 999.0;
}

abstract final class H {
  static const button = 54.0;
  static const input = 52.0;
  static const back = 44.0;
}

abstract final class T {
  static const head = 'Courgette'; // calligraphy, headings only (one weight)
  static const body = 'Manrope';
  static const fallback = ['NotoSansDevanagari'];

  static const h1 = TextStyle(fontFamily: head, fontFamilyFallback: fallback, fontSize: 28, fontWeight: FontWeight.w400, color: C.ink, height: 1.25);
  static const h2 = TextStyle(fontFamily: head, fontFamilyFallback: fallback, fontSize: 20, fontWeight: FontWeight.w400, color: C.ink, height: 1.3);
  static const h3 = TextStyle(fontFamily: head, fontFamilyFallback: fallback, fontSize: 17, fontWeight: FontWeight.w400, color: C.ink, height: 1.3);
  static const body15 = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 15, fontWeight: FontWeight.w400, color: C.ink, height: 1.45);
  static const strong = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 15, fontWeight: FontWeight.w600, color: C.ink, height: 1.45);
  static const secondary = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 13, fontWeight: FontWeight.w400, color: C.ink2, height: 1.4);
  static const label = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 12, fontWeight: FontWeight.w500, color: C.ink2, height: 1.3);
  /// Numbers people type or copy (phone, OTP, UTR, codes): never in the script font.
  static const digits = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 20, fontWeight: FontWeight.w600, color: C.ink, fontFeatures: [FontFeature.tabularFigures()]);
  static const price = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 16, fontWeight: FontWeight.w700, color: C.primary, fontFeatures: [FontFeature.tabularFigures()]);
  static const priceLarge = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 20, fontWeight: FontWeight.w700, color: C.ink, fontFeatures: [FontFeature.tabularFigures()]);
}

abstract final class M {
  static const fast = Duration(milliseconds: 150);
  static const normal = Duration(milliseconds: 220);
  static const curve = Curves.easeOut;
}
